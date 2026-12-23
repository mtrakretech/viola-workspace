<?php

namespace App\Support;

use App\Jobs\SendLiveActivity;
use App\Models\Client;
use App\Models\Setting;
use App\Models\Task;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/**
 * Reminders in the iPhone's Dynamic Island and on its Lock Screen.
 *
 * sync() compares what every iPhone should show with what it was told, and sends only the difference. Done,
 * removed, moved and reassigned reminders therefore need no code of their own. The countdown runs on the phone.
 */
final class LiveActivities
{
    /** Shown from two hours before its time until four hours after it. iOS stops any activity after eight hours. */
    public const HOURS_BEFORE = 2;
    public const HOURS_AFTER = 4;
    private const HOURS_ALLOWED = 8;
    /** iOS shows only a few at once. */
    private const PER_DEVICE = 4;

    public static function sync(): void
    {
        $devices = DB::table('live_activity_devices')->get(['id', 'user_id'])->keyBy('id');
        $open = DB::table('live_activities')->whereNull('ended_at')->orderBy('id')->get();
        if ($devices->isEmpty() && $open->isEmpty()) return;
        $wanted = self::wanted($devices->pluck('user_id')->unique());

        foreach ($open as $row) {
            $device = $devices->get($row->device_id);
            $content = $device && $device->user_id === $row->user_id ? $wanted->get($row->user_id)?->get($row->reminder) : null;
            $expired = Carbon::parse($row->started_at)->addHours(self::HOURS_ALLOWED)->isPast();
            if (!$row->token) {
                // The phone has not answered yet; without its token nothing can be changed there.
                if ($expired) self::ended($row->id);
            } elseif (!$content || $expired) {
                self::ended($row->id);
                SendLiveActivity::dispatch($row->id, 'end');
            } elseif (json_encode($content) !== $row->content) {
                DB::table('live_activities')->where('id', $row->id)->update(['content' => json_encode($content), 'remind_at' => Carbon::createFromTimestamp($content['due'], 'Asia/Baghdad'), 'updated_at' => now()]);
                SendLiveActivity::dispatch($row->id, 'update');
            }
        }

        // Same rules as reminder notifications: a switch for all of them, nothing new on Fridays, never from a developer's computer.
        if (now('Asia/Baghdad')->isFriday() || app()->environment('local') || !filter_var(Setting::get('reminder_notification_push', '1'), FILTER_VALIDATE_BOOLEAN)) return;
        foreach ($devices as $device) {
            $rows = DB::table('live_activities')->where('device_id', $device->id)->where('user_id', $device->user_id)->get(['reminder', 'remind_at', 'ended_at']);
            $room = self::PER_DEVICE - $rows->whereNull('ended_at')->count();
            foreach ($wanted->get($device->user_id, collect()) as $reminder => $content) {
                if ($room <= 0) break;
                // Shown before for this same time: the person closed it, or it ran out.
                if ($rows->contains(fn ($row) => $row->reminder === $reminder && (!$row->ended_at || Carbon::parse($row->remind_at)->timestamp === $content['due']))) continue;
                $id = DB::table('live_activities')->insertGetId([
                    'device_id' => $device->id, 'user_id' => $device->user_id, 'reminder' => $reminder, 'remind_at' => Carbon::createFromTimestamp($content['due'], 'Asia/Baghdad'),
                    'content' => json_encode($content), 'started_at' => now(), 'created_at' => now(), 'updated_at' => now(),
                ]);
                SendLiveActivity::dispatch($id, 'start');
                $room--;
            }
        }
        DB::table('live_activities')->where('ended_at', '<', now()->subDays(2))->delete();
    }

    /** What this iPhone may keep on screen. It closes everything else itself when the app opens. */
    public static function keep(int $device, int $user): array
    {
        $wanted = self::wanted(collect([$user]))->get($user, collect());
        return DB::table('live_activities')->where('device_id', $device)->where('user_id', $user)->whereNull('ended_at')->get(['id', 'reminder'])
            ->filter(fn ($row) => $wanted->has($row->reminder))->pluck('id')->map(fn ($id) => (string) $id)->values()->all();
    }

    public static function ended(int $id): void
    {
        DB::table('live_activities')->where('id', $id)->update(['ended_at' => now(), 'updated_at' => now()]);
    }

    /** The phone proves with this that it holds this activity: it is sent only inside the start message. */
    public static function ticket(int $id): string
    {
        return $id.'.'.hash_hmac('sha256', 'live-activity:'.$id, config('app.key'));
    }

    public static function storeToken(string $ticket, string $token): bool
    {
        $id = (int) $ticket;
        if (!hash_equals(self::ticket($id), $ticket)) return false;
        return DB::table('live_activities')->where('id', $id)->whereNull('ended_at')->update(['token' => Crypt::encryptString($token), 'updated_at' => now()]) > 0;
    }

    /** @return Collection<int, Collection<string, array>> user id → reminder → what the phone shows, the next one first */
    private static function wanted(Collection $users): Collection
    {
        $window = [now()->subHours(self::HOURS_AFTER), now()->addHours(self::HOURS_BEFORE)];
        $users = User::whereIn('id', $users)->where('is_active', true)->get()->reject(fn (User $user) => $user->isClient())->keyBy('id');
        if ($users->isEmpty()) return collect();
        $rows = DB::table('calendar_reminders')->whereIn('user_id', $users->keys())->whereBetween('remind_at', $window)->get()
            ->map(fn ($row) => (object) ['key' => 'r'.$row->id, 'user' => $row->user_id, 'by' => $row->created_by, 'client' => $row->client_id, 'name' => $row->subject_name, 'note' => $row->note, 'at' => $row->remind_at, 'group' => $row->group_id]);
        foreach (DB::table('task_reminders')->whereIn('user_id', $users->keys())->whereBetween('remind_at', $window)->get() as $row) {
            // Like the notification: only while this person may still see the task.
            $task = $users[$row->user_id]->scopeWorkspaceTasks(Task::query(), includeProductionOverview: true)->find($row->task_id);
            if ($task) $rows->push((object) ['key' => 't'.$row->id, 'user' => $row->user_id, 'by' => $row->user_id, 'client' => $task->client_id, 'name' => $task->external_name ?? 'Your task', 'note' => (string) $task->notes, 'at' => $row->remind_at, 'group' => null]);
        }
        $clients = Client::whereIn('id', $rows->pluck('client')->filter()->unique())->get()->keyBy('id');
        $names = User::whereIn('id', $rows->pluck('by')->unique())->pluck('name', 'id');
        $groups = DB::table('calendar_reminders')->whereIn('group_id', $rows->pluck('group')->filter()->unique())->selectRaw('group_id, COUNT(*) as total')->groupBy('group_id')->pluck('total', 'group_id');
        $first = fn (?string $name) => DailyStaffNotifications::firstName((string) $name);

        return $rows->reject(fn ($row) => $row->client && !$clients->get($row->client)?->is_active)
            // What comes next matters most, then what was missed last.
            ->sortBy(fn ($row) => ($late = Carbon::parse($row->at)->timestamp - now()->timestamp) >= 0 ? $late : 1e6 - $late)
            ->groupBy('user')->map(fn ($mine) => $mine->mapWithKeys(fn ($row) => [$row->key => [
                'name' => mb_strimwidth($clients->get($row->client)?->name ?? $row->name ?? 'Reminder', 0, 60, '…'),
                'note' => mb_strimwidth(trim(preg_replace('/\s+/u', ' ', (string) $row->note)), 0, 160, '…'),
                'due' => Carbon::parse($row->at)->timestamp,
                'by' => $row->by == $row->user ? '' : mb_strimwidth($first($names->get($row->by)), 0, 24, '…'),
                'others' => max(0, (int) $groups->get($row->group, 1) - 1),
                'late' => Carbon::parse($row->at)->isPast(),
            ]]));
    }
}
