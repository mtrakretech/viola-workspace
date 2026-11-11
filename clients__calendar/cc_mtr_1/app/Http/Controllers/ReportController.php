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
        foreach ($tasks->groupBy('client_id') as $clientId => $group) {
            $clientStats[] = [
                'name' => $group->first()->client->name ?? 'Unknown',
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
        $timeline = [];
        $currentDate = $startDate->copy();
        while ($currentDate->lte($endDate)) {
            $dateString = $currentDate->format('Y-m-d');

            // Count tasks scheduled for this day
            $postCount = $tasks->filter(function($t) use ($dateString) {
                return $t->scheduled_date && Carbon::parse($t->scheduled_date)->format('Y-m-d') === $dateString;
            })->count();

            $prepareCount = $tasks->filter(function($t) use ($dateString) {
                return $t->prepare_date && Carbon::parse($t->prepare_date)->format('Y-m-d') === $dateString;
            })->count();

            $productionCount = $tasks->filter(function($t) use ($dateString) {
                return $t->production_date && Carbon::parse($t->production_date)->format('Y-m-d') === $dateString;
            })->count();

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

        return Inertia::render('Reports/Index', [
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
