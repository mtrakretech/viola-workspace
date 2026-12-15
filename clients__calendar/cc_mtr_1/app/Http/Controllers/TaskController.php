<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Services\RoleTaskNotification;
use App\Models\Task;
use App\Models\TaskReference;
use App\Models\User;
use App\Models\WorkType;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class TaskController extends Controller
{
    private const PHASE_FILTERS = ['post', 'prepare', 'both', 'production'];
    private const DATE_FILTERS = ['today', 'tomorrow', 'this_week', 'this_month', 'all'];
    private const PER_PAGE_OPTIONS = ['10', '20', '50', '100'];

    public function index(Request $request)
    {
        $user = $request->user();
        $filters = $this->resolveFilters($request, $user);

        $query = Task::query()
            ->where(function ($query) {
                $query->whereNotNull('scheduled_date')->orWhereNotNull('prepare_date')->orWhereNotNull('production_date');
            })
            ->select(
                'id',
                'user_id',
                'client_id',
                'work_type_id',
                'scheduled_date',
                'prepare_date',
                'production_date',
                'cgi_date',
                'prepare_status',
                'production_status',
                'cgi_status',
                'status',
                'notes',
                'completed_at',
                'prepared_at',
                'produced_at',
                'cgied_at',
                'created_by',
                'created_at'
            )
            ->with([
                'client:id,name,main_logo_path,prepare_logo_path,post_logo_path,production_logo_path,cgi_logo_path',
                'workType:id,name,slug,color,prepare_bg_color,post_bg_color',
                'user:id,name,avatar',
                'creator:id,name',
            ]);

        if (!$user->isSuperAdmin()) {
            $query->assignedTo($user->id);
        }

        if ($filters['client_id'] !== '') {
            $query->where('client_id', $filters['client_id']);
        }

        if ($filters['work_type_id'] !== '') {
            $query->where('work_type_id', $filters['work_type_id']);
        }

        if ($filters['user_id'] !== '' && $user->isSuperAdmin()) {
            $query->where('user_id', $filters['user_id']);
        }

        $this->applyPhaseFilter($query, $filters['phase_filter']);
        $this->applyEffectiveStatusFilter($query, $filters['status'], $filters['phase_filter']);
        $this->applyDateFilter($query, $filters);
        $this->applyOrdering($query, $filters['phase_filter']);

        $tasks = $query
            ->paginate((int) $filters['per_page'])
            ->withQueryString();

        return Inertia::render('Tasks/Index', [
            'tasks' => $tasks,
            'clients' => fn () => $user->workspaceClients()->select('id', 'name', 'main_logo_path')->get(),
            'workTypes' => fn () => WorkType::where('is_active', true)->select('id', 'name', 'slug', 'color', 'prepare_bg_color', 'post_bg_color')->get(),
            'employees' => fn () => $user->isSuperAdmin() ? User::where('is_active', true)->select('id', 'name', 'avatar')->get() : collect(),
            'filters' => $filters,
        ]);
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->canCreateCalendarTasks(), 403);
        $validated = $this->validateTaskPayload($request);
        if (! $request->user()->isSuperAdmin()) abort_unless($request->user()->workspaceClients()->whereKey($validated['client_id'])->exists(), 403);
        $payload = $this->normalizeTaskPayload($validated);

        $payload['created_by'] = $request->user()->id;
        $payload['status'] = 'pending';
        $payload['prepare_status'] = 'pending';
        $payload['production_status'] = 'pending';
        $payload['cgi_status'] = 'pending';
        $payload['completed_at'] = null;
        $payload['prepared_at'] = null;
        $payload['produced_at'] = null;
        $payload['cgied_at'] = null;

        Task::create($payload);

        return back()->with('success', 'Task created successfully.');
    }

    public function storeBatch(Request $request)
    {
        abort_unless($request->user()->canCreateCalendarTasks(), 403);
        if (! $request->user()->isSuperAdmin()) abort_unless($request->user()->workspaceClients()->whereKey($request->input('client_id'))->exists(), 403);
        $validator = Validator::make($request->all(), [
            'user_id' => ['nullable', 'required_without:role_id', 'prohibits:role_id', Rule::exists('users', 'id')->where('is_active', true)],
            'role_id' => ['nullable', 'required_without:user_id', 'prohibits:user_id', 'exists:roles,id'],
            'client_id' => ['required', Rule::exists('clients', 'id')->where('is_active', true)],
            'tasks' => ['required', 'array', 'min:1', 'max:50'],
            'tasks.*.work_type_id' => ['required', 'exists:work_types,id'],
            'tasks.*.task_mode' => ['required', Rule::in(self::PHASE_FILTERS)],
            'tasks.*.scheduled_date' => ['nullable', 'date'],
            'tasks.*.prepare_date' => ['nullable', 'date'],
            'tasks.*.production_date' => ['nullable', 'date'],
            'tasks.*.cgi_date' => ['nullable', 'date'],
            'tasks.*.notes' => ['nullable', 'string', 'max:1000'],
            'tasks.*.files' => ['nullable', 'array', 'max:10'],
            'tasks.*.files.*' => ['file', 'max:51200'],
            'tasks.*.links' => ['nullable', 'array', 'max:20'],
            'tasks.*.links.*' => ['nullable', 'url:http,https', 'max:2048'],
        ]);

        $validator->after(function ($validator) use ($request) {
            $rows = $request->input('tasks', []);
            if (!is_array($rows)) {
                return;
            }
            foreach ($rows as $index => $row) {
                $requiredDates = match (is_array($row) ? ($row['task_mode'] ?? '') : '') {
                    'prepare' => ['prepare_date'],
                    'post' => ['scheduled_date'],
                    'both' => ['prepare_date', 'scheduled_date'],
                    'production' => ['production_date'],
                    'cgi' => ['cgi_date'],
                    default => [],
                };
                foreach ($requiredDates as $field) {
                    if (blank($row[$field] ?? null)) {
                        $validator->errors()->add("tasks.{$index}.{$field}", 'This date is required for the selected schedule type.');
                    }
                }
            }
        });

        $validated = $validator->validate();
        $assignees = !empty($validated['role_id'])
            ? User::where('is_active', true)->whereHas('roles', fn ($query) => $query->where('roles.id', $validated['role_id']))->pluck('id')->all()
            : [(int) $validated['user_id']];
        if (!$assignees) throw \Illuminate\Validation\ValidationException::withMessages(['role_id' => 'This role has no active members.']);
        $stored = [];
        try { DB::transaction(function () use ($validated, $request, $assignees, &$stored) {

            foreach ($validated['tasks'] as $row) {
                $payload = $this->normalizeTaskPayload(array_merge($row, [
                    'user_id' => $assignees[0],
                    'client_id' => $validated['client_id'],
                ]));
                $task = Task::create(array_merge($payload, [
                    'created_by' => $request->user()->id,
                    'status' => 'pending',
                    'prepare_status' => 'pending',
                    'production_status' => 'pending',
                    'cgi_status' => 'pending',
                ]));
                $task->assignees()->sync($assignees);
                foreach ($row['files'] ?? [] as $file) {
                    $path = $file->store('task-references', 'local');
                    if (! $path) throw new \RuntimeException('Unable to store task reference.');
                    $stored[] = $path;
                    $task->references()->create(['kind' => 'file', 'name' => mb_substr($file->getClientOriginalName(), 0, 255), 'value' => $path]);
                }
                foreach (array_filter($row['links'] ?? []) as $link) {
                    $task->references()->create(['kind' => 'link', 'name' => mb_substr($link, 0, 255), 'value' => $link]);
                }
            }
        }); } catch (\Throwable $error) { Storage::disk('local')->delete($stored); throw $error; }

        return back()->with('success', count($validated['tasks']).' tasks created successfully.');
    }

    public function update(Request $request, Task $task)
    {
        abort_unless($request->user()->canManageAllCalendarTasks() || (!$request->user()->isClient() && $request->user()->hasPermission('edit-tasks') && $task->isAssignedTo($request->user()->id)), 403);
        $validated = $this->validateTaskPayload($request);
        if (!$request->user()->canManageAllCalendarTasks()) {
            abort_unless((int) $validated['user_id'] === $task->user_id && (int) $validated['client_id'] === $task->client_id, 403, 'Task ownership and business cannot be reassigned.');
        }
        $payload = $this->normalizeTaskPayload($validated, $task);
        $spaceNotes = $request->validate([
            'space_notes' => ['sometimes', 'array', 'max:100'],
            'space_notes.*.id' => ['required', 'integer', 'distinct'],
            'space_notes.*.content' => ['nullable', 'string', 'max:10000'],
        ])['space_notes'] ?? [];
        $linked = $task->spaceNodes()->get();
        $ids = $linked->pluck('id')->all();
        $nodes = \App\Models\SpaceNode::whereIn('space_id', $linked->pluck('space_id'))->get()->keyBy('id');
        $connections = DB::table('space_connections')->whereIn('source_id', $nodes->keys())->whereIn('target_id', $nodes->keys())->get();
        do {
            $before = count($ids);
            foreach ($connections as $connection) {
                if (in_array($connection->source_id, $ids) && !in_array($connection->target_id, $ids)) $ids[] = $connection->target_id;
                if (in_array($connection->target_id, $ids) && !in_array($connection->source_id, $ids)) $ids[] = $connection->source_id;
            }
        } while (count($ids) !== $before);
        foreach ($spaceNotes as $note) {
            $node = $nodes->get($note['id']);
            abort_unless($node && in_array($node->id, $ids) && in_array($node->kind, ['text', 'note', 'comment', 'list']), 403);
            if (($node->content ?? '') !== ($note['content'] ?? '')) {
                abort_unless($request->user()->isSuperAdmin() || $request->user()->hasRole('content-writer'), 403);
            }
        }

        $references = $request->validate([
            'files' => ['nullable', 'array', 'max:10'],
            'files.*' => ['file', 'max:51200'],
            'links' => ['nullable', 'array', 'max:20'],
            'links.*' => ['nullable', 'url:http,https', 'max:2048'],
            'removed_references' => ['nullable', 'array'],
            'removed_references.*' => ['integer', Rule::exists('task_references', 'id')->where('task_id', $task->id)],
        ]);
        $removedIds = $references['removed_references'] ?? [];
        $remaining = $task->references()->whereNotIn('id', $removedIds)->get();
        if ($remaining->where('kind', 'file')->count() + count($references['files'] ?? []) > 10 ||
            $remaining->where('kind', 'link')->count() + count(array_filter($references['links'] ?? [])) > 20) {
            throw \Illuminate\Validation\ValidationException::withMessages(['files' => 'A task can have up to 10 files and 20 links.']);
        }
        $stored = [];
        $deletedFiles = [];
        try {
            DB::transaction(function () use ($task, $payload, $references, $removedIds, $spaceNotes, &$stored, &$deletedFiles) {
                $task->update($payload);
                foreach ($spaceNotes as $note) {
                    \App\Models\SpaceNode::whereKey($note['id'])->update(['content' => $note['content'] ?? null]);
                }
                $deletedFiles = $task->references()->whereIn('id', $removedIds)->where('kind', 'file')->pluck('value')->all();
                $task->references()->whereIn('id', $removedIds)->delete();
                foreach ($references['files'] ?? [] as $file) {
                    $path = $file->store('task-references', 'local');
                    if (! $path) throw new \RuntimeException('Unable to store task reference.');
                    $stored[] = $path;
                    $task->references()->create(['kind' => 'file', 'name' => mb_substr($file->getClientOriginalName(), 0, 255), 'value' => $path]);
                }
                foreach (array_filter($references['links'] ?? []) as $link) {
                    $task->references()->create(['kind' => 'link', 'name' => mb_substr($link, 0, 255), 'value' => $link]);
                }
            });
        } catch (\Throwable $error) { Storage::disk('local')->delete($stored); throw $error; }
        Storage::disk('local')->delete($deletedFiles);

        return back()->with('success', 'Task updated successfully.');
    }

    public function destroy(Task $task)
    {
        abort_unless(auth()->user()->canManageAllCalendarTasks() || (!auth()->user()->isClient() && auth()->user()->hasPermission('delete-tasks') && $task->isAssignedTo(auth()->id())), 403);
        $files = $task->references()->where('kind', 'file')->pluck('value')->all();
        $task->delete();
        Storage::disk('local')->delete($files);

        return back()->with('success', 'Task deleted successfully.');
    }

    public function reference(Request $request, Task $task, TaskReference $reference)
    {
        abort_unless($reference->task_id === $task->id && ($request->user()->isSuperAdmin() || $task->isAssignedTo($request->user()->id)), 403);
        abort_unless($reference->kind === 'file' && Storage::disk('local')->exists($reference->value), 404);
        return Storage::disk('local')->download($reference->value, $reference->name, ['X-Content-Type-Options' => 'nosniff']);
    }

    public function referencePreview(Request $request, Task $task, TaskReference $reference)
    {
        abort_unless($reference->task_id === $task->id && ($request->user()->isSuperAdmin() || $task->isAssignedTo($request->user()->id)), 403);
        abort_unless($reference->kind === 'file' && Storage::disk('local')->exists($reference->value), 404);
        $mime = Storage::disk('local')->mimeType($reference->value);
        abort_unless(in_array($mime, ['image/jpeg', 'image/png', 'image/gif', 'image/webp'], true), 404);
        return Storage::disk('local')->response($reference->value, null, ['Content-Type' => $mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store', 'Content-Security-Policy' => "default-src 'none'; sandbox"]);
    }

    public function published(Request $request, Task $task)
    {
        abort_unless($request->user()->canManageAllCalendarTasks() || (!$request->user()->isClient() && $task->isAssignedTo($request->user()->id)), 403);
        $workType = $task->workType;
        if (!in_array(strtolower(trim($workType?->slug ?? '')), ['design', 'post'], true) && strtolower(trim($workType?->name ?? '')) !== 'design') {
            throw \Illuminate\Validation\ValidationException::withMessages(['published' => 'Publishing is available for Design tasks only.']);
        }
        $data = $request->validate(['published' => ['required', 'boolean']]);
        DB::transaction(function () use ($task, $data, $request) {
            $task = Task::whereKey($task->id)->lockForUpdate()->firstOrFail();
            $task->forceFill(['published_at' => $data['published'] ? ($task->published_at ?? now()) : null])->save();
            if ($task->published_at && $task->isEffectivelyCompleted()) {
                \App\Services\PostedWorkNotification::send($request->user(), 'task-'.$task->id, $task->client?->name ?? $task->external_name ?? 'Task', '/clients-calendar/calendar?date='.$task->scheduled_date?->format('Y-m-d'), in_array($task->workType?->slug, ['reel', 'over-reel', 'production', 'cgi'], true));
            }
        });
        return back();
    }

    public function complete(Request $request, Task $task)
    {
        abort_unless($request->user()->canCompleteWorkspaceTask($task, 'post'), 403);
        $validated = $request->validate([
            'notes' => 'nullable|string|max:2000',
            'notify_roles' => 'sometimes|boolean',
        ]);

        DB::transaction(function () use ($request, $task, $validated) {
            $task = Task::whereKey($task->id)->lockForUpdate()->firstOrFail();
            $wasCompleted = $task->status === 'completed';
            $task->markCompleted($request->user()->hasPostOnlyAccess() ? null : ($validated['notes'] ?? null));
            if ($task->published_at && $task->isEffectivelyCompleted()) {
                \App\Services\PostedWorkNotification::send($request->user(), 'task-'.$task->id, $task->client?->name ?? $task->external_name ?? 'Task', '/clients-calendar/calendar?date='.$task->scheduled_date?->format('Y-m-d'), in_array($task->workType?->slug, ['reel', 'over-reel', 'production', 'cgi'], true));
            }

            if ($wasCompleted || empty($validated['notify_roles'])) return;

            $name = $task->client?->name ?? $task->external_name ?? 'Task';
            $date = $task->scheduled_date?->format('Y-m-d');
            $url = '/clients-calendar/calendar?'.http_build_query(['year' => $task->scheduled_date?->year, 'month' => $task->scheduled_date?->month, 'date' => $date, 'user_id' => $task->user_id]);
            RoleTaskNotification::send($request->user(), 'پۆست تەواو کرا ✅', 'سڵاو {name}، پۆستەکە تەواو کرا · '.\App\Support\DailyStaffNotifications::isolate($name).\App\Support\DailyStaffNotifications::senderLine($request->user()->name), $url, ['content-writer']);
        });

        return back();
    }

    public function prepare(Request $request, Task $task)
    {
        abort_unless($request->user()->canCompleteWorkspaceTask($task, 'prepare'), 403);
        $validated = $request->validate([
            'notes' => 'nullable|string|max:2000',
        ]);

        DB::transaction(function () use ($task, $validated, $request) {
            $task = Task::whereKey($task->id)->lockForUpdate()->firstOrFail();
            $task->markPrepared($validated['notes'] ?? null);
            if ($task->published_at && $task->isEffectivelyCompleted()) {
                \App\Services\PostedWorkNotification::send($request->user(), 'task-'.$task->id, $task->client?->name ?? $task->external_name ?? 'Task', '/clients-calendar/calendar?date='.$task->scheduled_date?->format('Y-m-d'), in_array($task->workType?->slug, ['reel', 'over-reel', 'production', 'cgi'], true));
            }
        });

        return back()->with('success', 'Task marked as prepared.');
    }

    public function produce(Request $request, Task $task)
    {
        abort_unless($request->user()->canCompleteWorkspaceTask($task, 'production'), 403);
        $validated = $request->validate([
            'notes' => 'nullable|string|max:2000',
        ]);

        $task->markProduced($validated['notes'] ?? null);

        return back()->with('success', 'Task marked as produced.');
    }

    public function cgi(Request $request, Task $task)
    {
        abort_unless($request->user()->canCompleteWorkspaceTask($task, 'cgi'), 403);
        $validated = $request->validate([
            'notes' => 'nullable|string|max:2000',
        ]);

        $task->markCgied($validated['notes'] ?? null);

        return back()->with('success', 'Task marked as CGI completed.');
    }

    public function revert(Request $request, Task $task)
    {
        if (!$request->user()->isSuperAdmin()) {
            abort(403, 'Only super admins can revert task status.');
        }

        $validated = $request->validate([
            'phase' => 'required|in:prepare,post,production',
        ]);

        if ($validated['phase'] === 'prepare') {
            $task->update([
                'prepare_status' => 'pending',
                'prepared_at' => null,
            ]);
        } elseif ($validated['phase'] === 'production') {
            $task->update([
                'production_status' => 'pending',
                'produced_at' => null,
            ]);
        } elseif ($validated['phase'] === 'cgi') {
            $task->update([
                'cgi_status' => 'pending',
                'cgied_at' => null,
            ]);
        } else {
            $task->update([
                'status' => 'pending',
                'completed_at' => null,
            ]);
        }

        return back()->with('success', 'Task status reverted to pending.');
    }

    private function resolveFilters(Request $request, $user): array
    {
        $phaseFilter = in_array($request->input('phase_filter'), self::PHASE_FILTERS, true)
            ? $request->input('phase_filter')
            : 'post';

        $hasCustomDateRange = $request->filled('date_from') || $request->filled('date_to');
        $dateFilter = in_array($request->input('date_filter'), self::DATE_FILTERS, true)
            ? $request->input('date_filter')
            : ($hasCustomDateRange ? '' : 'today');

        $perPage = in_array((string) $request->input('per_page'), self::PER_PAGE_OPTIONS, true)
            ? (string) $request->input('per_page')
            : '20';

        return [
            'status' => (string) $request->input('status', ''),
            'client_id' => (string) $request->input('client_id', ''),
            'work_type_id' => (string) $request->input('work_type_id', ''),
            'user_id' => $user->isSuperAdmin() ? (string) $request->input('user_id', '') : '',
            'phase_filter' => $phaseFilter,
            'date_filter' => $dateFilter,
            'date_from' => (string) $request->input('date_from', ''),
            'date_to' => (string) $request->input('date_to', ''),
            'per_page' => $perPage,
        ];
    }

    private function applyPhaseFilter(Builder $query, string $phaseFilter): void
    {
        match ($phaseFilter) {
            'prepare' => $query
                ->whereNotNull('prepare_date')
                ->whereNull('scheduled_date')
                ->whereNull('production_date')
                ->whereNull('cgi_date'),
            'both' => $query
                ->whereNotNull('prepare_date')
                ->whereNotNull('scheduled_date')
                ->whereNull('production_date')
                ->whereNull('cgi_date'),
            'production' => $query
                ->whereNotNull('production_date')
                ->whereNull('prepare_date')
                ->whereNull('scheduled_date')
                ->whereNull('cgi_date'),
            'cgi' => $query
                ->whereNotNull('cgi_date')
                ->whereNull('prepare_date')
                ->whereNull('scheduled_date')
                ->whereNull('production_date'),
            default => $query
                ->whereNotNull('scheduled_date')
                ->whereNull('prepare_date')
                ->whereNull('production_date')
                ->whereNull('cgi_date'),
        };
    }

    private function applyEffectiveStatusFilter(Builder $query, string $statusFilter, string $phaseFilter): void
    {
        if (!in_array($statusFilter, ['pending', 'completed'], true)) {
            return;
        }

        if ($phaseFilter === 'prepare') {
            $query->where('prepare_status', $statusFilter);
            return;
        }

        if ($phaseFilter === 'production') {
            $query->where('production_status', $statusFilter);
            return;
        }

        if ($phaseFilter === 'cgi') {
            $query->where('cgi_status', $statusFilter);
            return;
        }

        if ($phaseFilter === 'both') {
            if ($statusFilter === 'completed') {
                $query->where('prepare_status', 'completed')
                    ->where('status', 'completed');
            } else {
                $query->where(function (Builder $phaseQuery) {
                    $phaseQuery->where('prepare_status', 'pending')
                        ->orWhere('status', 'pending');
                });
            }

            return;
        }

        $query->where('status', $statusFilter);
    }

    private function applyDateFilter(Builder $query, array $filters): void
    {
        if ($filters['date_filter'] !== '' && $filters['date_filter'] !== 'all') {
            $today = Carbon::today();
            $tomorrow = Carbon::tomorrow();
            $startOfWeek = Carbon::now()->startOfWeek();
            $endOfWeek = Carbon::now()->endOfWeek();
            $startOfMonth = Carbon::now()->startOfMonth();
            $endOfMonth = Carbon::now()->endOfMonth();

            match ($filters['date_filter']) {
                'today' => $this->applyPhaseDatePredicate($query, $filters['phase_filter'], $today, $today),
                'tomorrow' => $this->applyPhaseDatePredicate($query, $filters['phase_filter'], $tomorrow, $tomorrow),
                'this_week' => $this->applyPhaseDatePredicate($query, $filters['phase_filter'], $startOfWeek, $endOfWeek),
                'this_month' => $this->applyPhaseDatePredicate($query, $filters['phase_filter'], $startOfMonth, $endOfMonth),
                default => null,
            };

            return;
        }

        if ($filters['date_from'] === '' && $filters['date_to'] === '') {
            return;
        }

        $start = $filters['date_from'] !== '' ? Carbon::parse($filters['date_from'])->startOfDay() : null;
        $end = $filters['date_to'] !== '' ? Carbon::parse($filters['date_to'])->endOfDay() : null;

        $this->applyPhaseDatePredicate($query, $filters['phase_filter'], $start, $end);
    }

    private function applyPhaseDatePredicate(Builder $query, string $phaseFilter, ?Carbon $start, ?Carbon $end): void
    {
        if ($phaseFilter === 'both') {
            $query->where(function (Builder $dateQuery) use ($start, $end) {
                $this->applySingleDateColumnPredicate($dateQuery, 'prepare_date', $start, $end);
                $dateQuery->orWhere(function (Builder $orQuery) use ($start, $end) {
                    $this->applySingleDateColumnPredicate($orQuery, 'scheduled_date', $start, $end);
                });
            });

            return;
        }

        $column = match ($phaseFilter) {
            'prepare' => 'prepare_date',
            'production' => 'production_date',
            'cgi' => 'cgi_date',
            default => 'scheduled_date',
        };

        $this->applySingleDateColumnPredicate($query, $column, $start, $end);
    }

    private function applySingleDateColumnPredicate(Builder $query, string $column, ?Carbon $start, ?Carbon $end): void
    {
        if ($start && $end) {
            $query->whereBetween($column, [$start, $end]);
            return;
        }

        if ($start) {
            $query->where($column, '>=', $start);
        }

        if ($end) {
            $query->where($column, '<=', $end);
        }
    }

    private function applyOrdering(Builder $query, string $phaseFilter): void
    {
        if ($phaseFilter === 'prepare') {
            $query->orderBy('prepare_date');
        } elseif ($phaseFilter === 'production') {
            $query->orderBy('production_date');
        } elseif ($phaseFilter === 'cgi') {
            $query->orderBy('cgi_date');
        } elseif ($phaseFilter === 'both') {
            $query->orderByRaw('LEAST(prepare_date, scheduled_date) ASC');
        } else {
            $query->orderBy('scheduled_date');
        }

        $query->orderByDesc('created_at')->orderByDesc('id');
    }

    private function validateTaskPayload(Request $request): array
    {
        $validator = Validator::make($request->all(), [
            'user_id' => ['required', 'exists:users,id'],
            'client_id' => ['required', Rule::exists('clients', 'id')->where('is_active', true)],
            'work_type_id' => ['required', 'exists:work_types,id'],
            'task_mode' => ['required', Rule::in(self::PHASE_FILTERS)],
            'scheduled_date' => ['nullable', 'date'],
            'prepare_date' => ['nullable', 'date'],
            'production_date' => ['nullable', 'date'],
            'cgi_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $validator->after(function ($validator) use ($request) {
            $mode = $request->input('task_mode');

            if ($mode === 'prepare' && !$request->filled('prepare_date')) {
                $validator->errors()->add('prepare_date', 'Prepare date is required for Prepare mode.');
            }

            if ($mode === 'post' && !$request->filled('scheduled_date')) {
                $validator->errors()->add('scheduled_date', 'Post date is required for Post mode.');
            }

            if ($mode === 'both') {
                if (!$request->filled('prepare_date')) {
                    $validator->errors()->add('prepare_date', 'Prepare date is required for Both mode.');
                }

                if (!$request->filled('scheduled_date')) {
                    $validator->errors()->add('scheduled_date', 'Post date is required for Both mode.');
                }
            }

            if ($mode === 'production' && !$request->filled('production_date')) {
                $validator->errors()->add('production_date', 'Production date is required for Production mode.');
            }

            if ($mode === 'cgi' && !$request->filled('cgi_date')) {
                $validator->errors()->add('cgi_date', 'CGI date is required for CGI mode.');
            }
        });

        return $validator->validate();
    }

    private function normalizeTaskPayload(array $validated, ?Task $existingTask = null): array
    {
        $mode = $validated['task_mode'];
        unset($validated['task_mode']);

        $payload = [
            'user_id' => $validated['user_id'],
            'client_id' => $validated['client_id'],
            'work_type_id' => $validated['work_type_id'],
            'notes' => $validated['notes'] ?? null,
            'scheduled_date' => null,
            'prepare_date' => null,
            'production_date' => null,
            'cgi_date' => null,
        ];

        if ($mode === 'post') {
            $payload['scheduled_date'] = $validated['scheduled_date'] ?? null;
        } elseif ($mode === 'prepare') {
            $payload['prepare_date'] = $validated['prepare_date'] ?? null;
        } elseif ($mode === 'both') {
            $payload['prepare_date'] = $validated['prepare_date'] ?? null;
            $payload['scheduled_date'] = $validated['scheduled_date'] ?? null;
        } elseif ($mode === 'production') {
            $payload['production_date'] = $validated['production_date'] ?? null;
        } else {
            $payload['cgi_date'] = $validated['cgi_date'] ?? null;
        }

        if (!$existingTask) {
            return $payload;
        }

        if (!in_array($mode, ['prepare', 'both'], true)) {
            $payload['prepare_status'] = 'pending';
            $payload['prepared_at'] = null;
        }

        if (!in_array($mode, ['post', 'both'], true)) {
            $payload['status'] = 'pending';
            $payload['completed_at'] = null;
        }

        if ($mode !== 'production') {
            $payload['production_status'] = 'pending';
            $payload['produced_at'] = null;
        }

        if ($mode !== 'cgi') {
            $payload['cgi_status'] = 'pending';
            $payload['cgied_at'] = null;
        }

        return $payload;
    }
}
