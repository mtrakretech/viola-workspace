<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Client;
use App\Models\Task;
use App\Models\WorkType;
use App\Support\FormerOwners;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Carbon\Carbon;

class ReportController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if ($user->isClient()) abort_unless($user->is_active && $user->workspaceClients()->exists(), 403);
        $visibleClients = $user->isClient() ? $user->workspaceClients()->pluck('id') : Client::query()->where('is_active', true)->pluck('id');
        $request->merge(['status' => 'all']);
        $request->validate(['client_id' => 'nullable|integer|exists:clients,id', 'status' => 'sometimes|in:all,pending,editing,posted,archived', 'start_date' => 'nullable|date', 'end_date' => 'nullable|date|after_or_equal:start_date']);

        // Get date ranges from query or default to current month
        $startDateStr = $request->get('start_date');
        $endDateStr = $request->get('end_date');

        $startDate = $startDateStr
            ? Carbon::parse($startDateStr)->startOfDay()
            : Carbon::now()->startOfMonth();

        $endDate = $endDateStr
            ? Carbon::parse($endDateStr)->endOfDay()
            : Carbon::now()->endOfMonth();

        // Base Query - Tasks that fall within the range based on any tracked phase date.
        $tasks = Task::whereIn('client_id', $visibleClients)->select(
            'id',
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
            'status'
        )
            ->with(['user:id,name,avatar', 'client:id,name,print_primary_color', 'workType:id,name,slug,color'])
            ->when($request->filled('client_id'), fn ($q) => $q->where('client_id', $request->integer('client_id')))
            ->where(function ($q) use ($startDate, $endDate) {
                $q->whereBetween('scheduled_date', [$startDate, $endDate])
                  ->orWhereBetween('prepare_date', [$startDate, $endDate])
                  ->orWhereBetween('production_date', [$startDate, $endDate])
                  ->orWhereBetween('cgi_date', [$startDate, $endDate]);
            })
            ->get();

        if (in_array($request->input('status'), ['editing', 'posted'], true)) {
            $tasks = $tasks->filter->isEffectivelyCompleted();
        } elseif ($request->input('status') === 'pending') {
            $tasks = $tasks->reject->isEffectivelyCompleted();
        }

        // 1. Tasks per Employee (Bar Chart). Finished work of a deleted person stays under their name.
        $former = FormerOwners::names();
        $formerOf = fn (Task $task) => $task->isEffectivelyCompleted() ? ($former[$task->id] ?? null) : null;
        $byPerson = $tasks->groupBy(fn ($task) => $formerOf($task)['key'] ?? $task->user_id);
        $employeeStats = [];
        foreach ($byPerson as $group) {
            $left = $formerOf($group->first());
            $employeeStats[] = [
                'name' => $left['name'] ?? $group->first()->user->name ?? 'Unassigned',
                'avatar_url' => $left ? null : $group->first()->user?->avatar_url,
                'count' => $group->count(),
                'design' => $group->filter(fn ($task) => in_array($task->workType?->slug, ['post', 'over-post', 'story', 'stories'], true))->count(),
                'video' => $group->filter(fn ($task) => in_array($task->workType?->slug, ['reel', 'over-reel', 'production', 'cgi'], true))->count(),
            ];
        }

        // 2. Tasks per Client (Pie Chart)
        $clientStats = [];
        foreach ($tasks->groupBy(fn ($task) => $task->client_id ? 'client:'.$task->client_id : 'external:'.$task->external_name) as $group) {
            $clientStats[] = [
                'name' => $group->first()->client->name ?? $group->first()->external_name ?? 'Unknown',
                'primary_color' => $group->first()->client?->print_primary_color,
                'count' => $group->count(),
                'design' => $group->filter(fn ($task) => in_array($task->workType?->slug, ['post', 'over-post', 'story', 'stories'], true))->count(),
                'video' => $group->filter(fn ($task) => in_array($task->workType?->slug, ['reel', 'over-reel', 'production', 'cgi'], true))->count(),
            ];
        }

        // 3. Tasks by Work Type (Polar Area Chart)
        $workTypeStats = [];
        foreach ($tasks->groupBy('work_type_id') as $wtId => $group) {
            $wt = $group->first()->workType;
            $workTypeStats[] = [
                'name' => $wt->name ?? 'Unknown',
                'color' => $wt->color ?? '#D4A017',
                'count' => $group->count(),
                'design' => $group->filter(fn ($task) => in_array($task->workType?->slug, ['post', 'over-post', 'story', 'stories'], true))->count(),
                'video' => $group->filter(fn ($task) => in_array($task->workType?->slug, ['reel', 'over-reel', 'production', 'cgi'], true))->count(),
            ];
        }

        // 4. Tasks by Phase (Doughnut Chart)
        $prepareOnly = $tasks->filter(fn($t) => $t->getTaskMode() === 'prepare')->count();
        $postOnly = $tasks->filter(fn($t) => $t->getTaskMode() === 'post')->count();
        $both = $tasks->filter(fn($t) => $t->getTaskMode() === 'both')->count();
        $productionOnly = $tasks->filter(fn($t) => $t->getTaskMode() === 'production')->count();

        $phaseStats = [
            ['name' => 'Prepare Only', 'count' => $prepareOnly],
            ['name' => 'Post Only', 'count' => $postOnly],
            ['name' => 'Both Phases', 'count' => $both],
            ['name' => 'Production Only', 'count' => $productionOnly],
        ];

        // 5. Completion Status (Radar Chart)
        $completionStats = [];
        foreach ($byPerson as $group) {
            $left = $formerOf($group->first());
            $completedCount = $group->filter->isEffectivelyCompleted()->count();

            $completionStats[] = [
                'name' => $left['name'] ?? $group->first()->user->name ?? 'Unassigned',
                'avatar_url' => $left ? null : $group->first()->user?->avatar_url,
                'completed' => $completedCount,
                'pending' => $group->count() - $completedCount,
            ];
        }

        // 6. Daily Timeline (Line Chart)
        // We will generate an array of dates between start and end date
        // Aggregate once rather than scanning all tasks for each calendar day.
        $phaseCounts = [];
        foreach (['scheduled_date', 'prepare_date', 'production_date', 'cgi_date'] as $field) {
            $phaseCounts[$field] = $tasks->countBy(fn ($task) => $task->$field?->toDateString() ?? '');
        }
        $timeline = [];
        $currentDate = $startDate->copy();
        while ($currentDate->lte($endDate)) {
            $dateString = $currentDate->format('Y-m-d');

            $postCount = $phaseCounts['scheduled_date']->get($dateString, 0);
            $prepareCount = $phaseCounts['prepare_date']->get($dateString, 0);
            $productionCount = $phaseCounts['production_date']->get($dateString, 0) + $phaseCounts['cgi_date']->get($dateString, 0);

            $timeline[] = [
                'date' => $currentDate->format('M d'),
                'raw_date' => $dateString,
                'posts' => $postCount,
                'prepares' => $prepareCount,
                'productions' => $productionCount,
                'total' => $postCount + $prepareCount + $productionCount
            ];

            $currentDate->addDay();
        }

        $packageMonths = [];
        for ($cursor = $startDate->copy()->startOfMonth(); $cursor->lte($endDate); $cursor->addMonth()) {
            $packageMonths[] = $cursor->format('Y-m');
        }
        $packageTasks = Task::whereIn('client_id', $visibleClients)->with('workType:id,slug')->whereBetween('scheduled_date', [$startDate, $endDate])->get()->groupBy('client_id');
        $targets = \App\Models\ClientMonthlyTarget::whereIn('month', $packageMonths)->get()->groupBy('client_id');
        $request->merge(['start_date' => $startDate->format('Y-m-d'), 'end_date' => $endDate->format('Y-m-d')]);
        $productionReport = app(ProductionReportController::class)->data($request, includeEntries: false);
        $productionByClient = $productionReport['summary']->keyBy('id');
        $packageProgress = Client::whereIn('id', $visibleClients)->where('is_active', true)->when($request->filled('client_id'), fn ($q) => $q->where('id', $request->integer('client_id')))->orderBy('name')->get()->map(function ($client) use ($packageTasks, $targets, $packageMonths, $productionByClient) {
            $clientTargets = $targets->get($client->id, collect())->keyBy('month');
            $tasks = $packageTasks->get($client->id, collect());
            $counts = [];
            foreach (['posts' => 'post', 'reels' => 'reel', 'stories' => 'story'] as $key => $slug) {
                $quota = collect($packageMonths)->sum(fn ($month) => max(0, (int) ($clientTargets->get($month)?->{$key} ?? $client->{'monthly_'.$key})));
                $scheduled = $tasks->filter(fn ($task) => in_array($task->workType?->slug, match ($key) { 'posts' => ['post', 'over-post'], 'reels' => ['reel', 'over-reel'], default => ['story', 'stories'] }, true))->count();
                if ($key === 'reels') {
                    // Production Team is the recording source; calendar bookings are not saved videos.
                    $scheduled = (int) ($productionByClient->get($client->id)['saved'] ?? 0);
                    $quota = (int) ($productionByClient->get($client->id)['planned'] ?? $quota);
                }
                if ($key === 'reels') $quota += (int) ($productionByClient->get($client->id)['extra'] ?? 0);
                $counts[$key] = ['quota' => $quota, 'scheduled' => $scheduled];
            }
            $total = collect($counts)->sum('quota');
            $covered = collect($counts)->sum(fn ($count) => min($count['quota'], $count['scheduled']));
            return ['id' => $client->id, 'name' => $client->name, 'logo' => $client->main_logo_url, 'counts' => $counts, 'progress' => $total > 0 ? (int) floor(100 * $covered / $total) : 0, 'hasPackage' => $total > 0];
        });
        $designTasks = $tasks->filter(fn ($task) => in_array($task->workType?->slug, ['post', 'over-post'], true));
        $designCompleted = $designTasks->filter->isEffectivelyCompleted()->count();

        return Inertia::render('Reports/Index', [
            'lateWork' => $user->isSuperAdmin() ? LateWorkController::lateCount() : null,
            'reelSummary' => [
                'scheduled' => $productionReport['totals']['planned'] + $productionReport['totals']['extra'],
                'extra' => $productionReport['totals']['extra'],
                'completed' => $productionReport['totals']['posted'],
                'edited' => $productionReport['totals']['edited_unposted'],
                'pending' => max(0, $productionReport['totals']['planned'] + $productionReport['totals']['extra'] - $productionReport['totals']['posted']),
            ],
            'designSummary' => ['scheduled' => $designTasks->count(), 'completed' => $designCompleted, 'pending' => $designTasks->count() - $designCompleted],
            'productionReport' => $productionReport,
            'packageProgress' => $packageProgress,
            'packageMonth' => $startDate->format('d M Y').' – '.$endDate->format('d M Y'),
            'topClients' => $packageProgress->sortByDesc(fn ($client) => collect($client['counts'])->sum('quota'))->take(5)->map(fn ($client) => [
                'id' => $client['id'], 'name' => $client['name'], 'logo' => $client['logo'],
                'posts' => $client['counts']['posts']['quota'], 'reels' => $client['counts']['reels']['quota'], 'stories' => $client['counts']['stories']['quota'],
            ])->values(),
            'startDate' => $startDate->format('Y-m-d'),
            'endDate' => $endDate->format('Y-m-d'),
            'stats' => [
                'employees' => $user->isClient() ? [] : $employeeStats,
                'clients' => $clientStats,
                'workTypes' => $workTypeStats,
                'phases' => $phaseStats,
                'completion' => $completionStats,
                'timeline' => $timeline,
                'recordings' => $productionReport['summary']->filter(fn ($client) => $client['saved'] > 0)->map(fn ($client) => [
                    'name' => $client['name'], 'total' => $client['saved'], 'edited' => $client['editing'], 'posted' => $client['posted'],
                ])->values(),
            ],
            'totalTasks' => $tasks->count(),
            'completedTasks' => $tasks->filter->isEffectivelyCompleted()->count(),
        ]);
    }
}
