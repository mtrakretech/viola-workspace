<?php

namespace App\Http\Middleware;

use App\Models\ActivityLog;
use App\Models\Client;
use App\Models\ProductionPlan;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;
use App\Models\User;
use Symfony\Component\HttpFoundation\Response;

class LogActivity
{
    public function handle(Request $request, Closure $next): Response
    {
        $actorBefore = $request->user();
        // Watching, reactions, private replies and upload parts stay out of the log: it keeps files and text for two months.
        $privateStory = $request->is('*workspace/stories/upload', '*workspace/stories/*/view', '*workspace/stories/*/react', '*workspace/stories/*/reply', '*workspace/stories/*/answer', '*workspace/stories/music/*')
            // What people write to each other is theirs alone.
            || $request->is('*workspace/chats', '*workspace/chats/*');
        if ($privateStory && $request->is('*workspace/chats/*') && $request->isMethod('get')) return $next($request);
        $recording = !$privateStory && in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)
            && !$request->is('*/activity/heartbeat', '*/notifications/push/status');
        $request->attributes->set('audit_recording', $recording);
        $bound = [];
        $notePath = $recording && $actorBefore && $request->is('*/workspace/notes') ? 'workspace-notes/'.$actorBefore->id.'.json' : null;
        $notesBefore = $notePath && \Illuminate\Support\Facades\Storage::disk('local')->exists($notePath)
            ? json_decode(\Illuminate\Support\Facades\Storage::disk('local')->get($notePath), true) : null;
        if ($recording && $actorBefore) {
            $disk = \Illuminate\Support\Facades\Storage::disk('local');
            if ($request->isMethod('delete') && preg_match('~/workspace/notes/attachments/([a-f0-9-]+)$~', '/'.$request->path(), $match)) {
                $path = 'workspace-note-attachments/'.$actorBefore->id.'/'.$match[1];
                if ($disk->exists($path)) \App\Support\ActivityRecorder::archive($request, $disk->path($path), 'Note attachment '.$match[1]);
            }
            if ($request->isMethod('delete') && preg_match('~/workspace/fonts/([a-f0-9-]+)$~', '/'.$request->path(), $match)) {
                foreach (['original', 'edited', 'json'] as $version) {
                    $path = 'workspace-fonts/'.$match[1].'.'.$version;
                    if ($disk->exists($path)) \App\Support\ActivityRecorder::archive($request, $disk->path($path), basename($path));
                }
            }
            foreach ($request->route()?->parameters() ?? [] as $key => $model) {
                if (!$model instanceof \Illuminate\Database\Eloquent\Model) continue;
                $request->attributes->set('audit_context', \App\Support\ActivityRecorder::context($model->getTable(), $model->getAttributes()));
                $bound[$key] = ['model' => $model, 'before' => \App\Support\ActivityRecorder::clean($model->getAttributes())];
                \App\Support\ActivityRecorder::archiveAttributes($request, $model->getAttributes());
                if ($model instanceof \App\Models\User || $model instanceof \App\Models\Role) {
                    $bound[$key]['permissions'] = $model->permissions()->get(['permissions.id', 'permissions.name'])->toArray();
                    if ($model instanceof \App\Models\User) $bound[$key]['roles'] = $model->roles()->get(['roles.id', 'roles.name'])->toArray();
                }
                if ($model instanceof \App\Models\Task) {
                    $bound[$key]['references'] = $model->references()->get()->map->getAttributes()->all();
                    foreach ($bound[$key]['references'] as $reference) \App\Support\ActivityRecorder::archiveAttributes($request, $reference);
                }
            }
        }
        try {
            $response = $next($request);
        } catch (Throwable $exception) {
            if ($request->isMethod('post') && $request->is('login', '*/login') && ! $request->user()) {
                ActivityLog::create([
                    'user_id' => null, 'user_name' => null, 'action' => 'auth.login_failed',
                    'category' => 'authentication', 'description' => 'Sign-in attempt failed',
                    'route_name' => $request->route()?->getName(), 'status_code' => 302,
                    'ip_address' => $request->ip(), 'user_agent' => mb_substr((string) $request->userAgent(), 0, 1000),
                    'metadata' => ['method' => 'POST', 'parameters' => [], 'fields' => ['email']], 'created_at' => now(),
                ]);
            }
            if ($actorBefore && !$privateStory && !$request->isMethod('get')) {
                $status = $exception instanceof \Illuminate\Validation\ValidationException ? 422
                    : ($exception instanceof \Symfony\Component\HttpKernel\Exception\HttpExceptionInterface ? $exception->getStatusCode() : 500);
                ActivityLog::create([
                    'user_id' => User::whereKey($actorBefore->id)->exists() ? $actorBefore->id : null,
                    'user_name' => $actorBefore->name, 'action' => ($request->route()?->getName() ?: $request->method()).'.failed',
                    'category' => $this->category($request->route()?->getName(), $request),
                    'description' => 'Unsuccessful '.strtolower($request->method()).' · '.$request->path(),
                    'route_name' => $request->route()?->getName(), 'status_code' => $status,
                    'ip_address' => $request->ip(), 'user_agent' => mb_substr((string) $request->userAgent(), 0, 1000),
                    'metadata' => ['method' => $request->method(), 'outcome' => 'unsuccessful',
                        'submitted' => \App\Support\ActivityRecorder::clean(($request->is('*/workspace/passwords*') ? [] : $request->except(['_token', '_method']))),
                        'error_type' => class_basename($exception)], 'created_at' => now(),
                ]);
            }
            throw $exception;
        }
        $route = $request->route();
        $routeName = $route?->getName();
        $isLogin = $request->isMethod('post') && $request->is('login', '*/login');
        $isLogout = $request->isMethod('post') && $request->is('logout', '*/logout');

        $isDownload = str_contains((string) $response->headers->get('Content-Disposition'), 'attachment');
        $isPageView = $request->isMethod('get') && !$request->expectsJson()
            && str_contains((string) $response->headers->get('Content-Type'), 'text/html');
        if (!$isPageView && !$isDownload && ! $isLogin && ! $isLogout && ! in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return $response;
        }

        if (str_starts_with((string) $routeName, 'activity-logs.') || !$recording && !$isPageView && !$isDownload && !$isLogin && !$isLogout) {
            return $response;
        }

        $actor = $request->user() ?? $actorBefore;
        $actorId = $actor && User::whereKey($actor->id)->exists() ? $actor->id : null;
        $action = $isLogin
            ? ($actor ? 'auth.login' : 'auth.login_failed')
            : ($isLogout ? 'auth.logout' : ($routeName ?: strtolower($request->method())));
        $category = $isLogin || $isLogout ? 'authentication' : $this->category($routeName, $request);
        $description = $isLogin
            ? ($actor ? 'User signed in' : 'Sign-in attempt failed')
            : ($isLogout ? 'User signed out' : ($isDownload ? 'Downloaded · '.($routeName ?: $request->path()) : $this->describe($routeName, $request)));

        $params = [];
        foreach (($route?->parameters() ?? []) as $key => $value) {
            if ($value instanceof \Illuminate\Database\Eloquent\Model) $params[$key] = $value->getKey();
            elseif (is_scalar($value) && ctype_digit((string) $value)) {
                $params[$key] = (int) $value;
            }
        }
        $fieldNames = collect(array_keys(($request->is('*/workspace/passwords*') ? [] : $request->except(['_token', '_method']))))
            ->reject(fn ($key) => preg_match('/password|token|secret|credential|authorization|file|avatar|logo/i', (string) $key))
            ->take(40)->values()->all();
        $metadata = ['method' => $request->method(), 'parameters' => $params, 'fields' => $fieldNames, 'path' => '/'.$request->path(), 'context' => $request->attributes->get('audit_context', [])];
        if (!$isLogin && !$isLogout && $actor) {
            $metadata['submitted'] = \App\Support\ActivityRecorder::clean(($request->is('*/workspace/passwords*') ? [] : $request->except(['_token', '_method'])));
            $metadata['events'] = $response->getStatusCode() < 400 && !$request->session()->has('errors')
                ? array_merge($request->attributes->get('audit_events', []), \App\Support\ActivityRecorder::bulkEvents($request)) : [];
            if ($notePath) $metadata['resources']['notes'] = ['before' => $notesBefore,
                'after' => json_decode(\Illuminate\Support\Facades\Storage::disk('local')->get($notePath) ?? 'null', true)];
            $metadata['outcome'] = $response->getStatusCode() >= 400 || $request->session()->has('errors') ? 'unsuccessful' : 'processed';
            foreach ($bound as $key => $snapshot) {
                $fresh = $snapshot['model']->fresh();
                $after = $fresh ? \App\Support\ActivityRecorder::clean($fresh->getAttributes()) : null;
                if ($snapshot['before'] !== $after) $metadata['resources'][$key] = ['before' => $snapshot['before'], 'after' => $after];
                foreach (['permissions', 'roles'] as $relation) {
                    if (!isset($snapshot[$relation])) continue;
                    $afterRelation = $fresh?->$relation()->get([$relation.'.id', $relation.'.name'])->toArray() ?? [];
                    if ($snapshot[$relation] !== $afterRelation) $metadata['resources'][$key.'_'.$relation] = ['before' => $snapshot[$relation], 'after' => $afterRelation];
                }
                if (isset($snapshot['references'])) $metadata['resources'][$key.'_references'] = [
                    'before' => $snapshot['references'], 'after' => $fresh?->references()->get()->map->getAttributes()->all() ?? []];
            }
            $archiveUploads = function ($files) use (&$archiveUploads, $request) {
                foreach ($files as $file) {
                    if (is_array($file)) $archiveUploads($file);
                    elseif ($file instanceof \Illuminate\Http\UploadedFile && $file->isValid())
                        \App\Support\ActivityRecorder::archive($request, $file->getRealPath(), $file->getClientOriginalName());
                }
            };
            $archiveUploads($request->allFiles());
            $metadata['files'] = array_values($request->attributes->get('audit_files', []));
        }

        if ($routeName === 'production-team.entries') {
            $clientRoute = $route?->parameter('client');
            $clientId = $clientRoute instanceof Client ? $clientRoute->id : (int) $clientRoute;
            $month = (string) $request->input('month', '');
            $position = (int) $route?->parameter('position');
            $plan = ProductionPlan::where(['client_id' => $clientId, 'month' => $month])->first();
            $entryId = $plan?->entries()->where('position', $position)->value('id');
            if ($entryId) {
                $change = DB::table('production_entry_changes')->where('production_entry_id', $entryId)->latest('id')->first();
                $metadata = array_merge($metadata, [
                    'client_id' => $clientId, 'client_name' => $clientRoute instanceof Client ? $clientRoute->name : null,
                    'month' => $month, 'position' => $position,
                    'changes' => $change ? json_decode($change->changes, true) : [],
                ]);
                $action = 'production.entry.updated';
                if ($metadata['client_name']) $description = "Updated {$metadata['client_name']} · XAM {$position} · plan {$month}";
            }
        }

        $context = $metadata['context'] ?? [];
        if (!$context) foreach ($metadata['events'] ?? [] as $event) { if (!empty($event['context'])) { $context = $event['context']; break; } }
        $metadata['context'] = $context;
        if (isset($context['task'])) {
            $task = $context['task'];
            $verb = str_contains((string) $routeName, 'complete') ? 'Completed'
                : (str_contains((string) $routeName, 'prepare') ? 'Prepared' : (str_contains((string) $routeName, 'revert') ? 'Reopened' : ($request->method() === 'DELETE' ? 'Deleted' : 'Updated')));
            $more = collect($metadata['events'] ?? [])->pluck('context.task.id')->filter()->unique()->count() - 1;
            $description = mb_substr($verb.' '.$task['name'].' #'.$task['id'].($more > 0 ? ' and '.$more.' more' : '').' · '.($context['client']['name'] ?? $task['external_name'] ?? 'Internal task').' · '.($task['date'] ?? 'Unscheduled'), 0, 255);
        }
        $request->attributes->set('audit_recording', false);
        ActivityLog::create([
            'user_id' => $actorId,
            'user_name' => $actor?->name,
            'action' => $action,
            'category' => $category,
            'description' => $description,
            'route_name' => $routeName,
            'status_code' => $response->getStatusCode(),
            'ip_address' => $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 1000),
            'metadata' => $metadata,
            'created_at' => now(),
        ]);

        return $response;
    }

    private function category(?string $routeName, Request $request): string
    {
        if (preg_match('~/(clients|assets)(/|$)~', '/'.$request->path())) return 'clients';
        if (str_contains($request->path(), 'notifications')) return 'notifications';
        if (preg_match('~/stories(/|$)~', '/'.$request->path())) return 'stories';
        if (str_contains($request->path(), 'space')) return 'spaces';
        if (str_contains($request->path(), 'brief')) return 'briefs';
        if (str_starts_with((string) $routeName, 'production-team')) return 'production';
        if (str_starts_with((string) $routeName, 'clients.')) return 'clients';
        if (str_starts_with((string) $routeName, 'users.')) return 'users';
        if (str_starts_with((string) $routeName, 'roles.')) return 'roles';
        if (str_starts_with((string) $routeName, 'tasks.')) return 'tasks';
        if (str_starts_with((string) $routeName, 'profile.')) return 'profile';
        if (str_starts_with((string) $routeName, 'settings.')) return 'settings';
        return 'other';
    }

    private function describe(?string $routeName, Request $request): string
    {
        $action = match ($request->method()) {
            'POST' => 'Created or submitted',
            'PUT', 'PATCH' => 'Updated',
            'DELETE' => 'Deleted',
            'GET' => 'Viewed',
            default => 'Changed',
        };
        $resource = str($routeName ?: $request->path())->replace(['.', '-', '_'], ' ')->lower()->squish()->value();
        return mb_substr($action.' '.$resource, 0, 255);
    }
}
