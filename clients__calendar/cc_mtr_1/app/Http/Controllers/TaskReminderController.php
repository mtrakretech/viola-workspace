<?php

namespace App\Http\Controllers;

use App\Models\Task;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TaskReminderController extends Controller
{
    public function store(Request $request, Task $task)
    {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        abort_unless($user->scopeWorkspaceTasks(Task::query(), includeProductionOverview: true)->whereKey($task->id)->exists(), 403);
        $data = $request->validate(['remind_at' => ['required', 'date', 'after:now']]);
        DB::table('task_reminders')->upsert([[
            'user_id' => $user->id,
            'task_id' => $task->id,
            'remind_at' => Carbon::parse($data['remind_at'])->setTimezone(config('app.timezone')),
            'created_at' => now(),
            'updated_at' => now(),
        ]], ['user_id', 'task_id'], ['remind_at', 'updated_at']);
        return back();
    }
}
