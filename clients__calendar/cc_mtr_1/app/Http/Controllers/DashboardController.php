<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\Client;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Carbon\Carbon;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $today = Carbon::today();
        $yesterday = Carbon::yesterday();
        $tomorrow = Carbon::tomorrow();

        if ($user->isClient()) {
            $this->ensureClientAccess($user);
        }

        $baseQuery = $user->scopeWorkspaceTasks(Task::query(), includeProductionOverview: true);

        $eagerLoad = [
            'user:id,name,avatar',
            'client:id,name,main_logo_path,prepare_logo_path,post_logo_path,production_logo_path,cgi_logo_path',
            'workType:id,name,slug,color,prepare_bg_color,post_bg_color',
        ];

        // Resolve task data once, and only when a requested prop needs it.
        $loadDayTasks = function () use ($baseQuery, $yesterday, $tomorrow, $eagerLoad, $user) {
            static $tasks;
            if ($tasks !== null) return $tasks;
            // Batch related records, as on Production Team; no persistent private cache.
            $tasks = (clone $baseQuery)
                ->where(function ($q) use ($yesterday, $tomorrow) {
                    $q->whereBetween('scheduled_date', [$yesterday, $tomorrow])
                        ->orWhereBetween('prepare_date', [$yesterday, $tomorrow])
                        ->orWhereBetween('production_date', [$yesterday, $tomorrow]);
                })
                ->with($eagerLoad)
                ->when($user->isProductionOnly(), fn ($query) => $query->orderByRaw('CASE WHEN user_id = ? THEN 0 ELSE 1 END', [$user->id]))
                ->orderBy('created_at')
                ->get();

            $tasks->each(function ($task) use ($user) {
                $task->setAttribute('can_complete_phases', collect(['post', 'prepare', 'production', 'cgi'])->filter(fn ($phase) => $user->canCompleteWorkspaceTask($task, $phase))->values()->all());
            });
            return $tasks;
        };
        $tasksOn = fn ($date) => $loadDayTasks()->filter(fn (Task $task) =>
            $task->scheduled_date?->isSameDay($date)
            || $task->prepare_date?->isSameDay($date)
            || $task->production_date?->isSameDay($date));
        $stats = function () use ($tasksOn, $today, $yesterday, $tomorrow, $baseQuery, $user) {
            $yesterdayTasks = $tasksOn($yesterday);
            $todayTasks = $tasksOn($today);
            $tomorrowTasks = $tasksOn($tomorrow);

            $monthStart = $today->copy()->startOfMonth();
            $monthEnd = $today->copy()->endOfMonth();

            $postingCount = (clone $baseQuery)
                ->whereNotNull('scheduled_date')
                ->whereBetween('scheduled_date', [$monthStart, $monthEnd])
                ->selectRaw('COUNT(DISTINCT DATE(scheduled_date)) as count')
                ->value('count');

            // Posting totals use the posting date, independently of preparation/production dates.
            $todayPosts = $todayTasks->filter(fn (Task $task) => $task->scheduled_date?->isSameDay($today)
                && in_array($task->workType?->slug, ['post', 'over-post'], true));
            $todayReels = $todayTasks->filter(fn (Task $task) => $task->scheduled_date?->isSameDay($today)
                && in_array($task->workType?->slug, ['reel', 'over-reel'], true));

            return [
                'posts_today' => $todayPosts->count(),
                'reels_today' => $todayReels->count(),
                'posts_completed_today' => $todayPosts->filter->isCompleted()->count(),
                'reels_completed_today' => $todayReels->filter->isCompleted()->count(),
                'total_today' => $todayTasks->count(),
                'completed_today' => $todayTasks->filter->isEffectivelyCompleted()->count(),
                'pending_today' => $todayTasks->reject->isEffectivelyCompleted()->count(),
                'total_yesterday' => $yesterdayTasks->count(),
                'total_tomorrow' => $tomorrowTasks->count(),
                'total_month' => (int) $postingCount,
                'active_clients' => $user->isProductionOnly() ? Client::where('is_active', true)->count() : $user->workspaceClients()->count(),
            ];
        };

        \App\Support\ReminderHealth::check();
        $hidePrivateFields = $user->isClient();

        return Inertia::render('Dashboard', [
            'dashboardDate' => $today->toDateString(),
            'todayTasks' => fn () => $this->serializeTasks($tasksOn($today), $hidePrivateFields),
            'yesterdayTasks' => fn () => $this->serializeTasks($tasksOn($yesterday), $hidePrivateFields),
            'tomorrowTasks' => fn () => $this->serializeTasks($tasksOn($tomorrow), $hidePrivateFields),
            'stats' => $stats,
            'taskReminderTimes' => fn () => \Illuminate\Support\Facades\DB::table('task_reminders')->where('user_id', $user->id)->where('remind_at', '>', now())->pluck('remind_at', 'task_id')->all(),
            'reminderTaskIds' => fn () => \Illuminate\Support\Facades\DB::table('task_reminders')->where('user_id', $user->id)->where('remind_at', '>', now())->pluck('task_id')->all(),
            'calendarReminders' => fn () => CalendarReminderController::visible($user, Carbon::create(2000, 1, 1), Carbon::create(9999, 12, 31), sharedDashboard: true),
            'stories' => fn () => \App\Support\StoryAccess::feed($user),
            'reminderDates' => ['yesterday' => $yesterday->toDateString(), 'today' => $today->toDateString(), 'tomorrow' => $tomorrow->toDateString()],
        ]);
    }

    private function ensureClientAccess(User $user): void
    {
        if (!$user->workspaceClients()->exists()) {
            abort(403, 'Client account must be linked to an active client.');
        }
    }

    private function serializeTasks($tasks, bool $hidePrivateFields): array
    {
        return $tasks->map(function (Task $task) use ($hidePrivateFields) {
            $payload = $task->toArray();

            if ($hidePrivateFields) {
                unset($payload['notes'], $payload['user']);
            }

            return $payload;
        })->values()->all();
    }
}
