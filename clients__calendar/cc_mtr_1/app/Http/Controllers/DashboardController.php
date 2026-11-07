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

        $baseQuery = $this->buildTaskQueryForUser($user);

        $eagerLoad = [
            'client:id,name,main_logo_path,prepare_logo_path,post_logo_path,production_logo_path,cgi_logo_path',
            'workType:id,name,slug,color,prepare_bg_color,post_bg_color',
        ];

        $yesterdayTasks = (clone $baseQuery)
            ->where(function ($q) use ($yesterday) {
                $q->where('scheduled_date', $yesterday)
                  ->orWhere('prepare_date', $yesterday)
                  ->orWhere('production_date', $yesterday)
                  ->orWhere('cgi_date', $yesterday);
            })
            ->with($eagerLoad)
            ->orderBy('created_at')
            ->get();

        $todayTasks = (clone $baseQuery)
            ->where(function ($q) use ($today) {
                $q->where('scheduled_date', $today)
                  ->orWhere('prepare_date', $today)
                  ->orWhere('production_date', $today)
                  ->orWhere('cgi_date', $today);
            })
            ->with($eagerLoad)
            ->orderBy('created_at')
            ->get();

        $tomorrowTasks = (clone $baseQuery)
            ->where(function ($q) use ($tomorrow) {
                $q->where('scheduled_date', $tomorrow)
                  ->orWhere('prepare_date', $tomorrow)
                  ->orWhere('production_date', $tomorrow)
                  ->orWhere('cgi_date', $tomorrow);
            })
            ->with($eagerLoad)
            ->orderBy('created_at')
            ->get();

        $monthStart = $today->copy()->startOfMonth();
        $monthEnd = $today->copy()->endOfMonth();

        $monthTasks = (clone $baseQuery)
            ->where(function ($q) use ($monthStart, $monthEnd) {
                $q->whereBetween('scheduled_date', [$monthStart, $monthEnd])
                    ->orWhereBetween('prepare_date', [$monthStart, $monthEnd])
                    ->orWhereBetween('production_date', [$monthStart, $monthEnd])
                    ->orWhereBetween('cgi_date', [$monthStart, $monthEnd]);
            })
            ->with($eagerLoad)
            ->orderByRaw('COALESCE(cgi_date, production_date, scheduled_date, prepare_date) ASC')
            ->get();

        $postingCount = (clone $baseQuery)
            ->whereNotNull('scheduled_date')
            ->whereBetween('scheduled_date', [$monthStart, $monthEnd])
            ->selectRaw('COUNT(DISTINCT DATE(scheduled_date)) as count')
            ->value('count');

        $cgiCount = (clone $baseQuery)
            ->whereNotNull('cgi_date')
            ->whereBetween('cgi_date', [$monthStart, $monthEnd])
            ->selectRaw('COUNT(DISTINCT DATE(cgi_date)) as count')
            ->value('count');

        $stats = [
            'total_today' => $todayTasks->count(),
            'completed_today' => $todayTasks->filter->isEffectivelyCompleted()->count(),
            'pending_today' => $todayTasks->reject->isEffectivelyCompleted()->count(),
            'total_yesterday' => $yesterdayTasks->count(),
            'total_tomorrow' => $tomorrowTasks->count(),
            'total_month' => (int) $postingCount,
            'total_cgi_month' => (int) $cgiCount,
            'active_clients' => $user->isClient() ? 1 : Client::where('is_active', true)->count(),
        ];

        $hidePrivateFields = $user->isClient();

        return Inertia::render('Dashboard', [
            'todayTasks' => $this->serializeTasks($todayTasks, $hidePrivateFields),
            'yesterdayTasks' => $this->serializeTasks($yesterdayTasks, $hidePrivateFields),
            'tomorrowTasks' => $this->serializeTasks($tomorrowTasks, $hidePrivateFields),
            'monthTasks' => $this->serializeTasks($monthTasks, $hidePrivateFields),
            'stats' => $stats,
        ]);
    }

    private function buildTaskQueryForUser(User $user)
    {
        if ($user->isSuperAdmin()) {
            return Task::query();
        }

        if ($user->isClient()) {
            return Task::where('client_id', $user->client_id);
        }

        return Task::where('user_id', $user->id);
    }

    private function ensureClientAccess(User $user): void
    {
        $hasActiveClient = $user->client()
            ->where('is_active', true)
            ->exists();

        if (! $user->client_id || ! $hasActiveClient) {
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
