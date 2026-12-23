<?php

namespace App\Support;

use App\Models\Client;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/** What happened to every reminder. Open ones live in calendar_reminders and task_reminders; closed ones are copied here. */
final class ReminderHistory
{
    private const LIMIT = 200;

    /** @param object $row a calendar_reminders row, or the same fields for a task */
    public static function close(object $row, string $status, ?int $by): void
    {
        DB::table('reminder_history')->insert([
            'status' => $status, 'user_id' => $row->user_id, 'created_by' => $row->created_by, 'closed_by' => $by, 'client_id' => $row->client_id,
            'subject_name' => $row->subject_name, 'note' => mb_substr((string) $row->note, 0, 1000), 'remind_at' => $row->remind_at, 'set_at' => $row->created_at, 'closed_at' => now(),
        ]);
    }

    /** Reminders for this person and the ones they set for others: open first, then the newest closed ones. */
    public static function for(User $user, ?User $viewer = null): array
    {
        $viewer ??= $user;
        $mine = fn ($query) => $query->where('user_id', $user->id)->orWhere('created_by', $user->id);
        $open = DB::table('calendar_reminders')->where($mine)->orderBy('remind_at')->limit(self::LIMIT)->get();
        $tasks = DB::table('task_reminders')->join('tasks', 'tasks.id', '=', 'task_reminders.task_id')->where('task_reminders.user_id', $user->id)->orderBy('task_reminders.remind_at')->limit(self::LIMIT)
            ->get(['task_reminders.id', 'task_reminders.user_id', 'task_reminders.user_id as created_by', 'tasks.client_id', 'tasks.notes as note', 'task_reminders.remind_at', 'task_reminders.created_at'])
            ->each(function ($row) { $row->subject_name = 'Your task'; $row->task = true; });
        $closed = DB::table('reminder_history')->where($mine)->orderByDesc('closed_at')->orderByDesc('id')->limit(self::LIMIT)->get();

        $rows = $open->concat($tasks)->sortBy('remind_at')->concat($closed);
        $people = User::whereIn('id', $rows->flatMap(fn ($row) => [$row->user_id, $row->created_by, $row->closed_by ?? null])->filter()->unique())->get()->keyBy('id');
        $clients = Client::whereIn('id', $rows->pluck('client_id')->filter()->unique())->get()->keyBy('id');
        $person = fn ($id) => ($found = $people->get($id)) ? ['id' => $found->id, 'name' => $found->name, 'avatar' => $found->avatar_url] : null;
        $time = fn ($value) => $value ? Carbon::parse($value, 'Asia/Baghdad')->toIso8601String() : null;

        return $rows->map(function ($row) use ($clients, $person, $time, $viewer) {
            $client = $clients->get($row->client_id);
            $status = $row->status ?? (Carbon::parse($row->remind_at, 'Asia/Baghdad')->isPast() ? 'waiting' : 'upcoming');
            return [
                'key' => (isset($row->status) ? 'h' : (isset($row->task) ? 't' : 'r')).$row->id, 'status' => $status,
                // Same rule as CalendarReminderController::complete.
                'finish' => $status === 'waiting' && !isset($row->task) && !$viewer->isClient() && ($row->user_id == $viewer->id || $viewer->isSuperAdmin()) ? (int) $row->id : null,
                'title' => $client?->name ?? $row->subject_name ?? 'Reminder', 'logo' => $client?->main_logo_url, 'note' => (string) $row->note,
                'remind_at' => $time($row->remind_at), 'set_at' => $time($row->set_at ?? $row->created_at ?? null), 'closed_at' => $time($row->closed_at ?? null),
                'for' => $person($row->user_id), 'set_by' => $person($row->created_by), 'closed_by' => $person($row->closed_by ?? null),
            ];
        })->values()->all();
    }
}
