<?php
namespace App\Http\Controllers;
use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class TaskReminderController extends Controller {
    public function store(Request $request, Task $task) {
        abort_unless($request->user()->scopeWorkspaceTasks(Task::query(), includeProductionOverview: true)->whereKey($task->id)->exists(), 403);
        $data = $request->validate(['remind_at' => ['required', 'date', 'after:now']]);
        DB::table('task_reminders')->updateOrInsert(['user_id' => $request->user()->id, 'task_id' => $task->id], ['remind_at' => \Carbon\Carbon::parse($data['remind_at'])->setTimezone(config('app.timezone')), 'updated_at' => now(), 'created_at' => now()]);
        return back();
    }
}
