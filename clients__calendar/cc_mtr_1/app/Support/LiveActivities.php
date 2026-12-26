<?php

namespace App\Support;

use App\Jobs\{SendLiveActivity, WakeIPhones};
use App\Models\Client;
use App\Models\Setting;
use App\Models\Task;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/**
 * Reminders in the iPhone's Dynamic Island and on its Lock Screen.
 *
 * sync() compares what every iPhone should show with what it was told, and sends only the difference. Done,
 * removed, moved and reassigned reminders therefore need no code of their own. The countdown runs on the phone.
 *
 * iOS 17.2 and later: started by push, the app may be closed. iOS 16.2 to 17.1 ("local" devices): Apple lets only
 * the open app start one, so the app does it when it is opened (local()); changes and the end still come by push.
 */
final class LiveActivities
{
    /** All of today's reminders are shown from this hour on; earlier ones from two hours before their time. */
    public const DAY_STARTS = 7;
    public const HOURS_BEFORE = 2;
    /** Missed ones stay until the day ends, and at least this long. */
    public const HOURS_AFTER = 4;
    /** iOS stops any activity after eight hours. Ours is replaced by a new one just before that. */
    private const MINUTES_ALLOWED = 470;
    /** A card the person swiped away comes back: this often every phone is asked whether it still has it. */
    private const CHECK_MINUTES = 10;
    /** iOS allows an app only a few at once. The card of the next reminder says how many more there are today. */
    private const PER_DEVICE = 5;

    public static function sync(): void
    {
        $devices = DB::table('live_activity_devices')->get(['id', 'user_id', 'local'])->keyBy('id');
        $open = DB::table('live_activities')->whereNull('ended_at')->orderBy('id')->get();
        if ($devices->isEmpty() && $open->isEmpty()) return;
        $wanted = self::wanted($devices->pluck('user_id')->unique());

        foreach ($open as $row) {
            $device = $devices->get($row->device_id);
            $content = $device && $device->user_id === $row->user_id ? $wanted->get($row->user_id)?->get($row->reminder) : null;
            $expired = Carbon::parse($row->started_at)->addMinutes(self::MINUTES_ALLOWED)->isPast();
            if (!$row->token) {
                // The phone has not answered yet; without its token nothing can be changed there.
                if ($expired) self::ended($row->id);
            } elseif (!$content || $expired) {
                self::ended($row->id);
                SendLiveActivity::dispatch($row->id, 'end');
            } elseif (json_encode($content) !== $row->content) {
                DB::table('live_activities')->where('id', $row->id)->update(['content' => json_encode($content), 'remind_at' => Carbon::createFromTimestamp($content['due'], 'Asia/Baghdad'), 'updated_at' => now()]);
                SendLiveActivity::dispatch($row->id, 'update');
            } elseif (Carbon::parse($row->updated_at)->addMinutes(self::CHECK_MINUTES)->isPast()) {
                DB::table('live_activities')->where('id', $row->id)->update(['updated_at' => now()]);
                SendLiveActivity::dispatch($row->id, 'check');
            }
        }

        // Shown, but the phone has not said how to reach it: wake the app, at most every 20 minutes (iOS allows few of these).
        foreach ($open->filter(fn ($row) => !$row->token && Carbon::parse($row->started_at)->lt(now()->subSeconds(40)))->pluck('user_id')->unique() as $user) {
            if (Cache::add('live-activity-wake:'.$user, 1, now()->addMinutes(20))) WakeIPhones::dispatch($user);
        }

        if (self::quiet()) return;
        foreach ($devices->where('local', 0) as $device) {
            foreach (self::missing($device, $wanted->get($device->user_id, collect())) as $reminder => $content) {
                SendLiveActivity::dispatch(self::add($device, $reminder, $content), 'start');
            }
        }
        DB::table('live_activities')->where('ended_at', '<', now()->subDays(2))->delete();
    }

    /** Reminders this iPhone should show and does not, as far as it has room. */
    private static function missing(object $device, Collection $wanted): Collection
    {
        $rows = DB::table('live_activities')->where('device_id', $device->id)->where('user_id', $device->user_id)->get(['reminder', 'remind_at', 'ended_at', 'closed']);
        return $wanted->reject(fn ($content, $reminder) => $rows->contains(fn ($row) => $row->reminder === $reminder && (
            !$row->ended_at
            // Apple refused it: only a new time tries again.
            || ($row->closed ? Carbon::parse($row->remind_at)->timestamp === $content['due']
                // Ended a moment ago, or swiped away: it comes back.
                : Carbon::parse($row->ended_at)->gt(now()->subMinute()))
        )))->take(max(0, self::PER_DEVICE - $rows->whereNull('ended_at')->count()));
    }

    private static function add(object $device, string $reminder, array $content): int
    {
        return DB::table('live_activities')->insertGetId([
            'device_id' => $device->id, 'user_id' => $device->user_id, 'reminder' => $reminder, 'remind_at' => Carbon::createFromTimestamp($content['due'], 'Asia/Baghdad'),
            'content' => json_encode($content), 'started_at' => now(), 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    /** Assigned reminders run every day, including Fridays. */
    public static function quiet(): bool
    {
        return app()->environment('local') || !filter_var(Setting::get('reminder_notification_push', '1'), FILTER_VALIDATE_BOOLEAN);
    }

    /**
     * While the app is open: what it must start now by itself. On iOS 16.2 to 17.1 that is all of them; on later ones
     * (from build 27) those that were swiped away, so they are back at once and not only at the next check.
     * @param string[] $shown the numbers of the activities on that phone
     */
    public static function local(object $device, array $shown): array
    {
        foreach (DB::table('live_activities')->where('device_id', $device->id)->whereNull('ended_at')->whereNotIn('id', array_map('intval', $shown))->get(['id', 'token', 'started_at']) as $row) {
            // Started by push a moment ago: it may still be on its way.
            if (!$device->local && Carbon::parse($row->started_at)->gt(now()->subMinutes(2))) continue;
            // It is not on the phone any more, or never appeared. Reminders stay until they are done, so it is started again.
            DB::table('live_activities')->where('id', $row->id)->delete();
        }
        if (self::quiet()) return [];
        $start = [];
        foreach (self::missing($device, self::wanted(collect([$device->user_id]))->get($device->user_id, collect())) as $reminder => $content) {
            $start[] = ['attributes' => self::attributes(self::add($device, $reminder, $content), $reminder), 'state' => $content, 'score' => self::score($content)];
        }
        return $start;
    }

    /** The highest one takes the Dynamic Island: the next reminder. Made from its time alone, so cards started at different moments compare well. */
    public static function score(array $content): float
    {
        return $content['late'] ? 10 : round(100 - 80 * ($content['due'] % 604800) / 604800, 3);
    }

    /** The part of an activity that never changes: ViolaReminderAttributes in the iPhone app. */
    public static function attributes(int $id, string $reminder): array
    {
        $number = (int) substr($reminder, 1);
        $client = Client::find($reminder[0] === 'r'
            ? DB::table('calendar_reminders')->where('id', $number)->value('client_id')
            : DB::table('task_reminders')->join('tasks', 'tasks.id', '=', 'task_reminders.task_id')->where('task_reminders.id', $number)->value('tasks.client_id'));
        return ['ticket' => self::ticket($id), 'reminder' => $reminder, 'logo' => TinyLogo::base64($client) ?? '', 'colors' => implode(',', ClientColors::for($client))];
    }

    /** What this iPhone may keep on screen. It closes everything else itself when the app opens. */
    public static function keep(int $device, int $user): array
    {
        $wanted = self::wanted(collect([$user]))->get($user, collect());
        return DB::table('live_activities')->where('device_id', $device)->where('user_id', $user)->whereNull('ended_at')->get(['id', 'reminder'])
            ->filter(fn ($row) => $wanted->has($row->reminder))->pluck('id')->map(fn ($id) => (string) $id)->values()->all();
    }

    /** Closed: Apple refuses it, so it can never be shown. It is not tried again for the same time. */
    public static function ended(int $id, bool $closed = false): void
    {
        DB::table('live_activities')->where('id', $id)->update(['ended_at' => now(), 'updated_at' => now()] + ($closed ? ['closed' => true] : []));
    }

    /** The phone proves with this that it holds this activity: it is sent only inside the start message. */
    public static function ticket(int $id): string
    {
        return $id.'.'.hash_hmac('sha256', 'live-activity:'.$id, config('app.key'));
    }

    public static function storeToken(string $ticket, string $token): bool
    {
        // Not a plain (int): PHP reads "12.3e4..." as 123000.
        $id = (int) strstr($ticket, '.', true);
        if (!hash_equals(self::ticket($id), $ticket)) return false;
        return DB::table('live_activities')->where('id', $id)->whereNull('ended_at')->update(['token' => Crypt::encryptString($token), 'updated_at' => now()]) > 0;
    }

    /** @return Collection<int, Collection<string, array>> user id → reminder → what the phone shows, the next one first */
    public static function wanted(Collection $users): Collection
    {
        $day = now('Asia/Baghdad');
        $window = [min($day->copy()->startOfDay(), $day->copy()->subHours(self::HOURS_AFTER)), $day->copy()->addHours(self::HOURS_BEFORE)];
        if ($day->hour >= self::DAY_STARTS) $window[1] = max($window[1], $day->copy()->endOfDay());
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
            ->groupBy('user')->map(fn ($mine) => $mine->take(self::PER_DEVICE)->values()->mapWithKeys(fn ($row, $place) => [$row->key => [
                'name' => mb_strimwidth($clients->get($row->client)?->name ?? $row->name ?? 'Reminder', 0, 60, '…'),
                'note' => mb_strimwidth(trim(preg_replace('/\s+/u', ' ', (string) $row->note)), 0, 160, '…'),
                'due' => Carbon::parse($row->at)->timestamp,
                'by' => $row->by == $row->user ? '' : mb_strimwidth($first($names->get($row->by)), 0, 24, '…'),
                'others' => max(0, (int) $groups->get($row->group, 1) - 1),
                'late' => Carbon::parse($row->at)->isPast(),
            ] + ($place === 0 && $mine->count() > self::PER_DEVICE ? ['more' => $mine->count() - self::PER_DEVICE] : [])]));
    }
}
