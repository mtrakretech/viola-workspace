<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\Setting;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use App\Support\CalendarSettings;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CalendarController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $isClient = $user->isClient();
        $previewClient = null;
        $selectedEmployee = null;

        if ($isClient) {
            $this->ensureClientAccess($user);
        }

        $month = max(1, min(12, (int) $request->input('month', Carbon::now()->month)));
        $year = max(2000, min(2100, (int) $request->input('year', Carbon::now()->year)));
        $canFilterOverview = !$isClient && $user->hasWorkspaceOverview();
        $overviewClientId = $canFilterOverview && !$user->isSuperAdmin() ? max(0, (int) $request->input('client_id', 0)) ?: null : null;
        $userId = $canFilterOverview ? $request->input('user_id') : null;
        $clientPreviewId = null;

        if (! $isClient && $user->isSuperAdmin()) {
            $clientPreviewId = max(0, (int) $request->input('client_id', 0)) ?: null;

            if ($clientPreviewId) {
                $previewClient = Client::query()
                    ->where('is_active', true)
                    ->whereHas('users', function ($builder) {
                        $builder->where('is_active', true)
                            ->whereHas('roles', fn ($roleQuery) => $roleQuery->where('slug', 'client'));
                    })
                    ->select(
                        'id',
                        'name',
                        'main_logo_path',
                        'prepare_logo_path',
                        'post_logo_path',
                        'production_logo_path',
                        'cgi_logo_path',
                        'print_primary_color',
                        'print_accent_color',
                        'print_reel_color'
                    )
                    ->findOrFail($clientPreviewId);

                $userId = null;
            }
        }

        $hidePrivateFields = $isClient || $previewClient !== null;

        $monthStart = Carbon::create($year, $month, 1)->startOfMonth();
        $monthEnd = Carbon::create($year, $month, 1)->endOfMonth();

        $eagerLoad = [
            'client:id,name,main_logo_path,prepare_logo_path,post_logo_path,production_logo_path,cgi_logo_path,print_primary_color,print_accent_color,print_reel_color',
            'workType:id,name,slug,color,prepare_bg_color,post_bg_color',
        ];

        if (! $hidePrivateFields) {
            $eagerLoad[] = 'user:id,name,avatar';
            $eagerLoad[] = 'references';
            $eagerLoad[] = 'spaceNodes';
        }

        $query = Task::query()
            ->select(
                'id',
                'published_at',
                'user_id',
                'client_id',
                'external_name',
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
            ->where(function ($builder) use ($monthStart, $monthEnd) {
                $builder->whereBetween('scheduled_date', [$monthStart, $monthEnd])
                    ->orWhereBetween('prepare_date', [$monthStart, $monthEnd])
                    ->orWhereBetween('production_date', [$monthStart, $monthEnd]);
            })
            ->with($eagerLoad);

        if ($isClient) {
            $user->scopeWorkspaceTasks($query);
        } elseif ($previewClient) {
            $query->where('client_id', $previewClient->id);
        } elseif (! $user->hasWorkspaceOverview()) {
            $query->assignedTo($user->id);
        } elseif ($userId) {
            $query->assignedTo($userId);
        }

        if ($overviewClientId) $query->where('client_id', $overviewClientId);

        $loadCalendar = function () use ($query, $hidePrivateFields) {
            static $calendar;
            if ($calendar !== null) return $calendar;

            $tasks = $query
                ->orderByRaw('COALESCE(production_date, scheduled_date, prepare_date) ASC')
                ->orderBy('created_at')
                ->get();

            $calendarOccurrencesByDate = [];
            $dayTasksByDate = [];
            $allNodes = collect();
            $connections = collect();
            $assets = collect();
            if (! $hidePrivateFields) {
                $spaceIds = $tasks->flatMap(fn ($task) => $task->spaceNodes->pluck('space_id'))->filter()->unique();
                if ($spaceIds->isNotEmpty()) {
                    $allNodes = \App\Models\SpaceNode::whereIn('space_id', $spaceIds)->get()->keyBy('id');
                    $connections = DB::table('space_connections')->whereIn('source_id', $allNodes->keys())->get();
                    $assets = DB::table('space_assets')->whereIn('space_node_id', $allNodes->keys())->get()->groupBy('space_node_id');
                }
            }

            foreach ($tasks as $task) {
                $taskPayload = $this->serializeTask($task, $hidePrivateFields, $allNodes, $connections, $assets);

                foreach ($this->buildCalendarOccurrences($task, $hidePrivateFields) as $occurrence) {
                    $dateKey = $occurrence['calendar_date'];

                    $calendarOccurrencesByDate[$dateKey][] = $occurrence;

                    if (! isset($dayTasksByDate[$dateKey])) {
                        $dayTasksByDate[$dateKey] = $this->emptyDayGroups();
                    }

                    $dayTasksByDate[$dateKey][$occurrence['calendar_phase']][] = $taskPayload;
                }
            }

            return $calendar = [$calendarOccurrencesByDate, $dayTasksByDate];
        };

        $canCreateTasks = $user->canCreateCalendarTasks();
        $employees = $canFilterOverview || $canCreateTasks
            ? User::query()
                ->where('is_active', true)
                ->whereDoesntHave('roles', fn ($builder) => $builder->where('slug', 'client'))
                ->select('id', 'name', 'avatar')
                ->orderBy('name')
                ->get()
            : collect([['id' => $user->id, 'name' => $user->name, 'avatar_url' => $user->avatar_url]]);

        $scheduleImportEmployees = $employees;
        $calendarClientSummary = function () use ($previewClient, $user, $year, $month, $loadCalendar) {
            if (!$previewClient || !$user->isSuperAdmin()) return null;
            $monthKey = sprintf('%04d-%02d', $year, $month);
            $clientData = Client::findOrFail($previewClient->id);
            $target = \App\Models\ClientMonthlyTarget::where('client_id', $previewClient->id)->where('month', $monthKey)->first();
            $plan = \App\Models\ProductionPlan::where('client_id', $previewClient->id)->where('month', $monthKey)->with('entries')->first();
            $limit = $plan?->override_count ?? $plan?->source_count ?? $target?->reels ?? $clientData->monthly_reels;
            $entries = $plan ? $plan->entries->filter(fn ($entry) => $entry->position <= $limit && ! $entry->cancelled) : collect();
            return [
                'posts' => $target?->posts ?? $clientData->monthly_posts,
                'reels' => $target?->reels ?? $clientData->monthly_reels,
                'stories' => $target?->stories ?? $clientData->monthly_stories,
                'xams' => $limit,
                'posted' => $entries->where('posted', true)->count(),
                'editing' => $entries->where('editing', true)->count(),
                'posts_done' => collect($loadCalendar()[0])->flatten(1)->where('calendar_phase', 'post')->where('phase_status', 'completed')->unique('task_id')->count(),
            ];
        };

        $clientPreviewClients = $canFilterOverview
            ? Client::query()
                ->where('is_active', true)
                ->when($user->isSuperAdmin(), fn ($query) => $query->whereHas('users', function ($builder) {
                    $builder->where('is_active', true)
                        ->whereHas('roles', fn ($roleQuery) => $roleQuery->where('slug', 'client'));
                }))
                ->select('id', 'name', 'main_logo_path')
                ->orderBy('name')
                ->get()
            : collect();

        if (! $isClient && ! $previewClient) {
            if ($canFilterOverview && $userId) {
                $selectedEmployeeModel = User::query()
                    ->where('is_active', true)
                    ->whereDoesntHave('roles', fn ($builder) => $builder->where('slug', 'client'))
                    ->select('id', 'name')
                    ->find($userId);

                if ($selectedEmployeeModel) {
                    $selectedEmployee = [
                        'id' => $selectedEmployeeModel->id,
                        'name' => $selectedEmployeeModel->name,
                    ];
                }
            } elseif (! $canFilterOverview) {
                $selectedEmployee = [
                    'id' => $user->id,
                    'name' => $user->name,
                ];
            }
        }

        return Inertia::render('Calendar/Index', [
            'calendarOccurrencesByDate' => fn () => $loadCalendar()[0],
            'dayTasksByDate' => fn () => $loadCalendar()[1],
            'calendarReminders' => fn () => $previewClient ? [] : CalendarReminderController::visible($user, $monthStart, $monthEnd),
            'month' => $month,
            'year' => $year,
            'selectedUserId' => $userId ? (int) $userId : null,
            'selectedClientId' => $previewClient?->id ?? $overviewClientId,
            'selectedEmployee' => $selectedEmployee,
            'previewClient' => $previewClient ? [
                'id' => $previewClient->id,
                'name' => $previewClient->name,
                'main_logo_url' => $previewClient->main_logo_url,
                'prepare_logo_url' => $previewClient->prepare_logo_url,
                'post_logo_url' => $previewClient->post_logo_url,
                'production_logo_url' => $previewClient->production_logo_url,
                'cgi_logo_url' => $previewClient->cgi_logo_url,
                'print_primary_color' => $previewClient->print_primary_color,
                'print_accent_color' => $previewClient->print_accent_color,
                'print_reel_color' => $previewClient->print_reel_color,
            ] : null,
            'employees' => $employees,
            'scheduleImportEmployees' => $scheduleImportEmployees,
            'clientPreviewClients' => $isClient ? $user->workspaceClients()->get(['id','name','main_logo_path'])->map(fn ($client) => ['id'=>$client->id,'name'=>$client->name,'main_logo_url'=>$client->main_logo_url]) : $clientPreviewClients,
            'calendarClientSummary' => $calendarClientSummary,
            'clients' => fn () => $user->workspaceClients()->select('id', 'name', 'main_logo_path')->orderBy('name')->get(),
            'workTypes' => fn () => $isClient
                ? collect()
                // Over tasks are logged from Workspace Tools, not the calendar form.
                : WorkType::where('is_active', true)->where('slug', 'not like', 'over-%')->select('id', 'name', 'slug', 'color', 'prepare_bg_color', 'post_bg_color')->orderBy('name')->get(),
            'users' => $employees,
            'assignmentRoles' => $canCreateTasks ? \App\Models\Role::whereHas('users', fn ($query) => $query->where('is_active', true))->orderBy('name')->get(['id', 'name']) : [],
            'canCreateTasks' => $canCreateTasks,
            'canFilterOverview' => $canFilterOverview,
            'recentScheduleImports' => $user->isSuperAdmin()
                ? DB::table('calendar_schedule_imports')
                    ->where('created_by', $user->id)
                    ->orderByDesc('created_at')
                    ->limit(6)
                    ->get([
                        'id',
                        'source_filename',
                        'target_month',
                        'created_count',
                        'skipped_count',
                        'removed_count',
                        'removed_at',
                        'created_at',
                    ])
                : collect(),
            'settings' => fn () => collect(CalendarSettings::defaults())
                ->mapWithKeys(fn ($default, $key) => [$key => Setting::get($key, $default)])
                ->all(),
        ]);
    }

    private function buildCalendarOccurrences(Task $task, bool $hidePrivateFields): array
    {
        $baseOccurrence = [
            'task_id' => $task->id,
            'client' => $task->client ? [
                'id' => $task->client->id,
                'name' => $task->client->name,
            ] : ($task->external_name ? ['id' => null, 'name' => $task->external_name] : null),
            'user' => ! $hidePrivateFields && $task->user ? [
                'id' => $task->user->id,
                'name' => $task->user->name,
                'avatar_url' => $task->user->avatar_url,
            ] : null,
            'work_type' => $task->workType ? [
                'id' => $task->workType->id,
                'name' => $task->workType->name,
                'slug' => $task->workType->slug,
                'color' => $task->workType->color,
            ] : null,
        ];

        $occurrences = [];

        if ($task->prepare_date) {
            $occurrences[] = array_merge($baseOccurrence, [
                'occurrence_key' => "{$task->id}:prepare:{$task->prepare_date->format('Y-m-d')}",
                'calendar_date' => $task->prepare_date->format('Y-m-d'),
                'calendar_phase' => 'prepare',
                'phase_status' => $task->prepare_status,
                'client_logo_url' => $task->client?->getLogoUrlForPhase('prepare'),
            ]);
        }

        if ($task->scheduled_date) {
            $occurrences[] = array_merge($baseOccurrence, [
                'occurrence_key' => "{$task->id}:post:{$task->scheduled_date->format('Y-m-d')}",
                'calendar_date' => $task->scheduled_date->format('Y-m-d'),
                'calendar_phase' => 'post',
                'phase_status' => $task->status,
                'client_logo_url' => $task->client?->getLogoUrlForPhase('post'),
            ]);
        }

        if ($task->production_date) {
            $occurrences[] = array_merge($baseOccurrence, [
                'occurrence_key' => "{$task->id}:production:{$task->production_date->format('Y-m-d')}",
                'calendar_date' => $task->production_date->format('Y-m-d'),
                'calendar_phase' => 'production',
                'phase_status' => $task->production_status,
                'client_logo_url' => $task->client?->getLogoUrlForPhase('production'),
            ]);
        }

        return $occurrences;
    }

    private function serializeTask(Task $task, bool $hidePrivateFields, $allNodes, $connections, $assets): array
    {
        $payload = $task->toArray();
        $payload['can_edit'] = auth()->user()->canManageAllCalendarTasks() || (!auth()->user()->isClient() && $task->isAssignedTo(auth()->id()) && auth()->user()->hasPermission('edit-tasks'));
        $payload['can_complete_phases'] = collect(['post', 'prepare', 'production', 'cgi'])->filter(fn ($phase) => auth()->user()->canCompleteWorkspaceTask($task, $phase))->values()->all();
        if (! $task->client && $task->external_name) $payload['client'] = ['id' => null, 'name' => $task->external_name];
        foreach (['scheduled_date', 'prepare_date', 'production_date', 'cgi_date'] as $field) {
            $payload[$field] = $task->$field?->format('Y-m-d');
        }

        if ($hidePrivateFields) {
            unset($payload['notes'], $payload['user'], $payload['references'], $payload['space_nodes']);
        } else {
            $spaceNodes = $task->spaceNodes;
            $taskNodes = $allNodes->whereIn('space_id', $spaceNodes->pluck('space_id')->filter());
            $ids = $spaceNodes->pluck('id')->all();
            do {
                $before = count($ids);
                foreach ($connections->whereIn('source_id', $taskNodes->keys()) as $connection) {
                    if (in_array($connection->source_id, $ids) && !in_array($connection->target_id, $ids)) $ids[] = $connection->target_id;
                    if (in_array($connection->target_id, $ids) && !in_array($connection->source_id, $ids)) $ids[] = $connection->source_id;
                }
            } while (count($ids) !== $before);
            $payload['space_nodes'] = $taskNodes->only($ids)->map(fn ($node) => [
                'id' => $node->id, 'space_id' => $node->space_id, 'title' => $node->title, 'kind' => $node->kind, 'content' => $node->content,
                'file_name' => $node->file_name, 'url' => $node->file_path ? '/clients-calendar/spaces/files/'.$node->id : (in_array($node->kind, ['link', 'reference']) ? $node->content : null),
                'assets' => $assets->get($node->id, collect())->map(fn ($asset) => ['id' => $asset->id, 'kind' => $asset->kind, 'name' => $asset->name, 'url' => $asset->kind === 'file' ? '/clients-calendar/spaces/assets/'.$asset->id : $asset->value])->all(),
            ])->values()->all();
            $payload['references'] = $task->references->map(fn ($reference) => [
                'id' => $reference->id, 'kind' => $reference->kind, 'name' => $reference->name,
                'url' => $reference->kind === 'link' ? $reference->value : route('tasks.reference', [$task, $reference], false),
                'preview_url' => $reference->kind === 'file' && preg_match('/\.(jpe?g|png|gif|webp)$/i', $reference->name) ? route('tasks.reference.preview', [$task, $reference], false) : null,
            ])->all();
        }

        return $payload;
    }

    private function emptyDayGroups(): array
    {
        return [
            'prepare' => [],
            'post' => [],
            'production' => [],
        ];
    }

    private function ensureClientAccess(User $user): void
    {
        if (!$user->workspaceClients()->exists()) {
            abort(403, 'Client account must be linked to an active client.');
        }
    }
}
