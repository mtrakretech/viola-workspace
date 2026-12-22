<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** Request-local snapshots: credentials never enter the audit record. */
class ActivityRecorder
{
    public static function clean(array $values): array
    {
        if (preg_match('/password|token|secret|credential|private.key|api.key/i', (string) ($values['key'] ?? $values['name'] ?? ''))) unset($values['value'], $values['content']);
        $out = [];
        foreach ($values as $key => $value) {
            if (preg_match('/password|token|secret|credential|authorization|cookie|session|private.key|api.key|encrypted|_token/i', (string) $key)) continue;
            if (is_array($value)) $out[$key] = self::clean($value);
            elseif (is_scalar($value) || $value === null) $out[$key] = $value;
        }
        return $out;
    }

    public static function recordData(array $row): array
    {
        $data = self::clean($row);
        foreach (['client_id' => ['clients', 'client_name'], 'user_id' => ['users', 'user_name'],
            'created_by' => ['users', 'created_by_name'], 'work_type_id' => ['work_types', 'work_type_name'],
            'role_id' => ['roles', 'role_name']] as $key => [$table, $label]) {
            if (!empty($row[$key])) $data[$label] = \Illuminate\Support\Facades\DB::table($table)->where('id', $row[$key])->value('name');
        }
        return $data;
    }

    public static function event(string $event, array $payload): void
    {
        if (!app()->bound('request')) return;
        $request = request();
        if (!$request->attributes->get('audit_recording')) return;
        $model = $payload[0] ?? null;
        if (!$model instanceof Model || $model instanceof \App\Models\ActivityLog) return;
        $kind = explode(':', explode('.', $event)[1] ?? '')[0];
        if (!in_array($kind, ['created', 'updated', 'deleting'])) return;
        $before = $kind === 'created' ? null : self::recordData($model->getRawOriginal());
        $after = $kind === 'deleting' ? null : self::recordData($model->getAttributes());
        if ($before === $after) return;
        self::archiveAttributes($request, $model->getRawOriginal());
        $events = $request->attributes->get('audit_events', []);
        $events[] = ['type' => $kind === 'deleting' ? 'deleted' : $kind,
            'resource' => class_basename($model), 'table' => $model->getTable(), 'id' => $model->getKey(),
            'name' => $model->getAttribute('name') ?? $model->getAttribute('title') ?? $model->getAttribute('label'),
            'before' => $before, 'after' => $after, 'context' => self::context($model->getTable(), $model->getAttributes())];
        $request->attributes->set('audit_events', $events);
    }

    public static function context(string $table, array $row): array
    {
        $task = $table === 'tasks' ? $row : (isset($row['task_id'])
            ? (array) \Illuminate\Support\Facades\DB::table('tasks')->find($row['task_id']) : []);
        $clientId = $table === 'clients' ? ($row['id'] ?? null) : ($row['client_id'] ?? $task['client_id'] ?? null);
        $client = $table === 'clients' ? new \App\Models\Client($row) : ($clientId ? \App\Models\Client::find($clientId) : null);
        $context = [];
        if ($client) {
            $context['client'] = ['id' => $clientId, 'name' => $client->name, 'logo_url' => $client->main_logo_url];
            $path = $client->main_logo_path ?: $client->logo_path;
            if (is_string($path) && !str_contains($path, '..') && !str_starts_with($path, '/') && !str_contains($path, '://') && Storage::disk('public')->exists($path)) {
                $full = Storage::disk('public')->path($path);
                self::archive(request(), $full, basename($path));
                $context['client']['logo_file'] = hash_file('sha256', $full);
            }
        }
        if ($task) {
            $workType = isset($task['work_type_id']) ? \Illuminate\Support\Facades\DB::table('work_types')->where('id', $task['work_type_id'])->value('name') : null;
            $assignees = \Illuminate\Support\Facades\DB::table('users')->whereIn('id', function ($query) use ($task) {
                $query->select('user_id')->from('task_assignees')->where('task_id', $task['id']);
            })->pluck('name')->all();
            if (!$assignees && isset($task['user_id'])) $assignees = \Illuminate\Support\Facades\DB::table('users')->where('id', $task['user_id'])->pluck('name')->all();
            $context['task'] = ['id' => $task['id'], 'name' => $workType ?: $task['external_name'] ?? 'Task',
                'work_type' => $workType, 'date' => $task['scheduled_date'] ?? null,
                'prepare_date' => $task['prepare_date'] ?? null, 'production_date' => $task['production_date'] ?? null,
                'cgi_date' => $task['cgi_date'] ?? null, 'assignees' => $assignees,
                'notes' => $task['notes'] ?? null, 'external_name' => $task['external_name'] ?? null];
        }
        return $context;
    }

    /** Also cover query-builder bulk updates/deletes, which bypass model events. */
    public static function beforeQuery(string $sql, array $bindings, $connection): void
    {
        if (!app()->bound('request') || !request()->attributes->get('audit_recording')) return;
        // Look at the query before the account: reading the account runs a select itself, which
        // comes back here and never ends when the account is not loaded yet.
        if (!preg_match('/^\s*(update|delete from)\s+[`"]?([a-zA-Z_][a-zA-Z0-9_]*)[`"]?\s/i', $sql, $match)) return;
        if (!request()->user()) return;
        $table = $match[2];
        if (preg_match('/^(activity_logs|sessions|cache|jobs|failed_jobs|job_batches|workspace_activity_|workspace_push_|workspace_passwords|password_reset)/', $table)) return;
        $whereAt = stripos($sql, ' where ');
        $where = $whereAt === false ? '' : substr($sql, $whereAt);
        $offset = $whereAt === false ? count($bindings) : substr_count(substr($sql, 0, $whereAt), '?');
        $rows = $connection->select('select * from `'.$table.'`'.$where, array_slice($bindings, $offset));
        $snapshots = request()->attributes->get('audit_bulk', []);
        foreach ($rows as $row) {
            $row = (array) $row;
            if (!isset($row['id'])) continue;
            $key = $table.':'.$row['id'];
            if (isset($snapshots[$key])) continue;
            self::archiveAttributes(request(), $row);
            $snapshots[$key] = ['table' => $table, 'id' => $row['id'], 'before' => self::recordData($row), 'context' => self::context($table, $row)];
        }
        request()->attributes->set('audit_bulk', $snapshots);
    }

    public static function inserted(\Illuminate\Database\Events\QueryExecuted $query): void
    {
        // Query first, account second, for the same reason as in beforeQuery().
        if (!app()->bound('request') || !request()->attributes->get('audit_recording')) return;
        if (!preg_match('/^insert into [`"]?([a-zA-Z_][a-zA-Z0-9_]*)[`"]?\s*\(/i', $query->sql, $match)) return;
        if (!request()->user()) return;
        $table = $match[1];
        if (preg_match('/^(activity_logs|sessions|cache|jobs|failed_jobs|job_batches|workspace_activity_|workspace_push_|workspace_passwords|password_reset)/', $table)) return;
        $id = $query->connection->getPdo()->lastInsertId();
        if (!$id || !$query->connection->getSchemaBuilder()->hasColumn($table, 'id')) return;
        $row = $query->connection->table($table)->find($id);
        if (!$row) return;
        $row = (array) $row;
        $events = request()->attributes->get('audit_inserts', []);
        $events[$table.':'.$id] = ['type' => 'created', 'resource' => str_replace('_', ' ', $table), 'table' => $table,
            'id' => $id, 'name' => $row['name'] ?? $row['title'] ?? $row['label'] ?? null,
            'before' => null, 'after' => self::recordData($row), 'context' => self::context($table, $row)];
        request()->attributes->set('audit_inserts', $events);
    }

    public static function bulkEvents(Request $request): array
    {
        $events = [];
        foreach ($request->attributes->get('audit_inserts', []) as $insert) {
            if (!collect($request->attributes->get('audit_events', []))->contains(fn ($event) => ($event['table'] ?? null) === $insert['table'] && $event['id'] == $insert['id'])) $events[] = $insert;
        }
        foreach ($request->attributes->get('audit_bulk', []) as $snapshot) {
            if (collect($request->attributes->get('audit_events', []))->contains(fn ($event) => ($event['table'] ?? null) === $snapshot['table'] && $event['id'] == $snapshot['id'])) continue;
            $after = \Illuminate\Support\Facades\DB::table($snapshot['table'])->where('id', $snapshot['id'])->first();
            $after = $after ? self::recordData((array) $after) : null;
            if ($snapshot['before'] === $after) continue;
            $events[] = ['type' => $after === null ? 'deleted' : 'updated', 'resource' => str_replace('_', ' ', $snapshot['table']),
                'id' => $snapshot['id'], 'name' => $snapshot['before']['name'] ?? $snapshot['before']['title'] ?? null,
                'before' => $snapshot['before'], 'after' => $after, 'context' => $snapshot['context']];
        }
        return $events;
    }

    public static function archiveAttributes(Request $request, array $attributes): void
    {
        foreach (self::clean($attributes) as $key => $value) {
            if (!is_string($value) || !preg_match('/file|path|image|avatar|logo|attachment|value/', (string) $key)) continue;
            // Settings values can contain JSON or multiline text, not file paths.
            if (strlen($value) > 1024 || preg_match('/[\x00-\x1f\x7f]/', $value) || str_starts_with(ltrim($value), '[') || str_starts_with(ltrim($value), '{')) continue;
            if (str_contains($value, '..') || str_starts_with($value, '/') || str_contains($value, '://')) continue;
            foreach (['local', 'public'] as $diskName) {
                $disk = Storage::disk($diskName);
                if (!$disk->exists($value) || !$disk->getDriver()->fileExists($value)) continue;
                self::archive($request, $disk->path($value), basename($value));
                break;
            }
        }
    }

    public static function archive(Request $request, string $path, string $name): void
    {
        if (!is_file($path)) return;
        $id = hash_file('sha256', $path);
        $relative = 'activity-archive/'.now()->format('Y-m-d').'/'.$id;
        if (!Storage::disk('local')->exists($relative)) {
            $stream = fopen($path, 'rb');
            try { Storage::disk('local')->put($relative, $stream); } finally { fclose($stream); }
        }
        $files = $request->attributes->get('audit_files', []);
        $files[$id] = ['id' => $id, 'name' => $name, 'path' => $relative, 'size' => filesize($path), 'mime' => (new \finfo(FILEINFO_MIME_TYPE))->file($path)];
        $request->attributes->set('audit_files', $files);
    }
}
