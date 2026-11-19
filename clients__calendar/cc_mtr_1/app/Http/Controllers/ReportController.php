<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Client;
use App\Models\Task;
use App\Models\WorkType;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Carbon\Carbon;

class ReportController extends Controller
{
    public function index(Request $request)
    {
        // Require Super Admin permission
        if (!auth()->user()->isSuperAdmin()) {
            abort(403, 'Unauthorized action.');
        }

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
        $tasks = Task::select(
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
            ->with(['user:id,name,avatar', 'client:id,name', 'workType:id,name,color'])
            ->where(function ($q) use ($startDate, $endDate) {
                $q->whereBetween('scheduled_date', [$startDate, $endDate])
                  ->orWhereBetween('prepare_date', [$startDate, $endDate])
                  ->orWhereBetween('production_date', [$startDate, $endDate]);
            })
            ->get();

        // 1. Tasks per Employee (Bar Chart)
        $employeeStats = [];
        foreach ($tasks->groupBy('user_id') as $userId => $group) {
            $employeeStats[] = [
                'name' => $group->first()->user->name ?? 'Unassigned',
                'avatar_url' => $group->first()->user?->avatar_url,
                'count' => $group->count()
            ];
        }

        // 2. Tasks per Client (Pie Chart)
        $clientStats = [];
        foreach ($tasks->groupBy(fn ($task) => $task->client_id ? 'client:'.$task->client_id : 'external:'.$task->external_name) as $group) {
            $clientStats[] = [
                'name' => $group->first()->client->name ?? $group->first()->external_name ?? 'Unknown',
                'count' => $group->count()
            ];
        }

        // 3. Tasks by Work Type (Polar Area Chart)
        $workTypeStats = [];
        foreach ($tasks->groupBy('work_type_id') as $wtId => $group) {
            $wt = $group->first()->workType;
            $workTypeStats[] = [
                'name' => $wt->name ?? 'Unknown',
                'color' => $wt->color ?? '#D4A017',
                'count' => $group->count()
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
        foreach ($tasks->groupBy('user_id') as $userId => $group) {
            $completedCount = $group->filter->isEffectivelyCompleted()->count();

            $completionStats[] = [
                'name' => $group->first()->user->name ?? 'Unassigned',
                'avatar_url' => $group->first()->user?->avatar_url,
                'completed' => $completedCount,
                'pending' => $group->count() - $completedCount,
            ];
        }

        // 6. Daily Timeline (Line Chart)
        // We will generate an array of dates between start and end date
        // Aggregate once rather than scanning all tasks for each calendar day.
        $phaseCounts = [];
        foreach (['scheduled_date', 'prepare_date', 'production_date'] as $field) {
            $phaseCounts[$field] = $tasks->countBy(fn ($task) => $task->$field?->toDateString() ?? '');
        }
        $timeline = [];
        $currentDate = $startDate->copy();
        while ($currentDate->lte($endDate)) {
            $dateString = $currentDate->format('Y-m-d');

            $postCount = $phaseCounts['scheduled_date']->get($dateString, 0);
            $prepareCount = $phaseCounts['prepare_date']->get($dateString, 0);
            $productionCount = $phaseCounts['production_date']->get($dateString, 0);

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

        $packageMonth = Carbon::now('Asia/Baghdad')->startOfMonth();
        $packageTasks = Task::with('workType:id,slug')->whereBetween('scheduled_date', [$packageMonth, $packageMonth->copy()->endOfMonth()])->get()->groupBy('client_id');
        $targets = \App\Models\ClientMonthlyTarget::where('month', $packageMonth->format('Y-m'))->get()->keyBy('client_id');
        $packageProgress = Client::where('is_active', true)->orderBy('name')->get()->map(function ($client) use ($packageTasks, $targets) {
            $target = $targets->get($client->id);
            $tasks = $packageTasks->get($client->id, collect());
            $counts = [];
            foreach (['posts' => 'post', 'reels' => 'reel', 'stories' => 'story'] as $key => $slug) {
                $quota = max(0, (int) ($target?->{$key} ?? $client->{'monthly_'.$key}));
                $scheduled = $tasks->filter(fn ($task) => in_array($task->workType?->slug, [$slug, $key], true))->count();
                $counts[$key] = ['quota' => $quota, 'scheduled' => $scheduled];
            }
            $total = collect($counts)->sum('quota');
            $covered = collect($counts)->sum(fn ($count) => min($count['quota'], $count['scheduled']));
            return ['id' => $client->id, 'name' => $client->name, 'logo' => $client->main_logo_url, 'counts' => $counts, 'progress' => $total > 0 ? (int) floor(100 * $covered / $total) : 0, 'hasPackage' => $total > 0];
        });
        return Inertia::render('Reports/Index', [
            'packageProgress' => $packageProgress,
            'packageMonth' => $packageMonth->format('F Y'),
            'topClients' => Client::where('is_active', true)
                ->orderByRaw('(COALESCE(monthly_posts, 0) + COALESCE(monthly_reels, 0) + COALESCE(monthly_stories, 0)) DESC')
                ->orderBy('id')->limit(5)->get()->map(fn ($client) => [
                    'id' => $client->id, 'name' => $client->name, 'logo' => $client->main_logo_url,
                    'posts' => (int) $client->monthly_posts, 'reels' => (int) $client->monthly_reels,
                    'stories' => (int) $client->monthly_stories,
                ]),
            'startDate' => $startDate->format('Y-m-d'),
            'endDate' => $endDate->format('Y-m-d'),
            'stats' => [
                'employees' => $employeeStats,
                'clients' => $clientStats,
                'workTypes' => $workTypeStats,
                'phases' => $phaseStats,
                'completion' => $completionStats,
                'timeline' => $timeline,
                'recordings' => \App\Models\ProductionEntry::query()
                    ->join('production_plans', 'production_plans.id', '=', 'production_entries.production_plan_id')
                    ->join('clients', 'clients.id', '=', 'production_plans.client_id')
                    ->whereBetween('production_entries.recorded_at', [$startDate, $endDate])
                    ->where('production_entries.cancelled', false)
                    ->whereRaw('production_entries.position <= COALESCE(production_plans.override_count, production_plans.source_count)')
                    ->selectRaw('clients.name, COUNT(*) as total, SUM(CASE WHEN production_entries.editing = 1 THEN 1 ELSE 0 END) as edited, SUM(CASE WHEN production_entries.posted = 1 THEN 1 ELSE 0 END) as posted')
                    ->groupBy('clients.id', 'clients.name')->toBase()->get(),
            ],
            'totalTasks' => $tasks->count(),
            'completedTasks' => $tasks->filter->isEffectivelyCompleted()->count(),
        ]);
    }
}
