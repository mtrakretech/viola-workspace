<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Deletes an account without taking shared work with it. The database deletes
 * tasks, reminders and announcements together with the person they belong to or
 * were made by, so the ones that concern others get a new owner first.
 */
class UserRemoval
{
    /** @param User|null $by The admin who takes over what nobody else shares; must not be $user. */
    public static function run(User $user, ?User $by): void
    {
        $requests = DB::transaction(function () use ($user, $by) {
            if ($by) {
                FormerOwners::remember($user);
                self::handOverTasks($user->id, $by->id);
                DB::table('calendar_reminders')->where('created_by', $user->id)->where('user_id', '<>', $user->id)->update(['created_by' => $by->id]);
                DB::table('workspace_announcements')->where('created_by', $user->id)->update(['created_by' => $by->id]);
            }

            // Attendance refuses to lose its person: their own records go, others' records stay.
            $requests = DB::table('workspace_attendance_requests')->where('user_id', $user->id)->pluck('id');
            DB::table('workspace_attendance_messages')->where('user_id', $user->id)->delete();
            DB::table('workspace_attendance_messages')->whereIn('request_id', $requests)->delete();
            DB::table('workspace_attendance_chat')->where('user_id', $user->id)->delete();
            DB::table('workspace_attendance_requests')->where('user_id', $user->id)->delete();
            DB::table('workspace_attendance_requests')->where('reviewer_id', $user->id)->update(['reviewer_id' => null]);

            $user->delete();

            return $requests;
        });

        foreach ($requests as $id) Storage::disk('local')->delete('attendance-proofs/'.$id);
    }

    /** To someone who shares the task, else to its creator, else to the admin. */
    private static function handOverTasks(int $user, int $by): void
    {
        $tasks = DB::table('tasks')->where('user_id', $user)->get(['id', 'created_by']);
        $active = DB::table('users')->where('is_active', true)->where('id', '<>', $user)->pluck('id', 'id');
        $shared = DB::table('task_assignees')->join('tasks', 'tasks.id', '=', 'task_assignees.task_id')
            ->where('tasks.user_id', $user)->whereIn('task_assignees.user_id', $active)
            ->groupBy('task_assignees.task_id')->selectRaw('task_assignees.task_id, min(task_assignees.user_id) as heir')->pluck('heir', 'task_id');

        $tasks->groupBy(fn ($task) => $shared[$task->id] ?? $active[$task->created_by] ?? $by)
            ->each(fn ($group, $heir) => $group->pluck('id')->chunk(500)
                ->each(fn ($ids) => DB::table('tasks')->whereIn('id', $ids)->update(['user_id' => $heir])));

        DB::table('tasks')->where('created_by', $user)->update(['created_by' => $by]);
    }
}
