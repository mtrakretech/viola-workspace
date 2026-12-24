<?php

namespace App\Support;

use App\Jobs\SendAndroidReminders;
use App\Models\Client;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * The day's reminders as one card that stays in the Android notifications: the twin of LiveActivities, same rules.
 *
 * The phone always gets the whole list, so a lost message repairs itself with the next one. The countdown, the turn
 * to "overdue" and "the person removed it" live on the phone (ReminderCards.kt in the Android app).
 */
final class AndroidReminders
{
    public static function sync(): void
    {
        $devices = DB::table('android_reminder_devices')->get(['id', 'user_id', 'shown']);
        if ($devices->isEmpty()) return;
        $wanted = LiveActivities::wanted($devices->pluck('user_id')->unique());
        foreach ($devices as $device) {
            $list = self::list($device, $wanted->get($device->user_id, collect()));
            $now = json_encode($list);
            // Nothing told yet and nothing to tell is no change.
            if ($now === ($device->shown ?? '[]')) continue;
            DB::table('android_reminder_devices')->where('id', $device->id)->update(['shown' => $now, 'updated_at' => now()]);
            SendAndroidReminders::dispatch($device->id);
        }
    }

    /** The app is open: the answer holds everything it should show, logos included. */
    public static function open(object $device): array
    {
        $list = self::list($device, LiveActivities::wanted(collect([$device->user_id]))->get($device->user_id, collect()));
        DB::table('android_reminder_devices')->where('id', $device->id)->update(['shown' => json_encode($list), 'updated_at' => now()]);
        return self::message($list);
    }

    /** @return array<string, array> reminder → content; empty is written as [] in the database */
    private static function list(object $device, Collection $wanted): array
    {
        // Nothing new now, but what is on the phone stays and changes.
        if (LiveActivities::quiet()) $wanted = $wanted->intersectByKeys(json_decode($device->shown ?? '[]', true));
        return $wanted->all();
    }

    /** @return array{at: int, cards: array<int, array>, logos: array<string, string>} "at" lets the phone ignore a message that arrives late */
    public static function message(array $list): array
    {
        $ids = fn (string $kind) => collect(array_keys($list))->filter(fn ($key) => $key[0] === $kind)->map(fn ($key) => (int) substr($key, 1));
        $clients = DB::table('calendar_reminders')->whereIn('id', $ids('r'))->pluck('client_id', 'id')->mapWithKeys(fn ($client, $id) => ['r'.$id => $client])
            ->union(DB::table('task_reminders')->join('tasks', 'tasks.id', '=', 'task_reminders.task_id')->whereIn('task_reminders.id', $ids('t'))->pluck('tasks.client_id', 'task_reminders.id')->mapWithKeys(fn ($client, $id) => ['t'.$id => $client]));
        $models = Client::whereIn('id', $clients->filter()->unique())->get()->keyBy('id');
        $cards = $logos = [];
        foreach ($list as $key => $content) {
            $client = $models->get($clients->get($key));
            $logo = TinyLogo::base64($client);
            $name = $logo ? substr(md5($logo), 0, 12) : '';
            if ($logo) $logos[$name] = $logo;
            $cards[] = ['id' => $key, 'name' => $content['name'], 'note' => $content['note'], 'due' => $content['due'], 'more' => $content['more'] ?? 0, 'colors' => implode(',', ClientColors::for($client)), 'logo' => $name];
        }
        return ['at' => (int) (microtime(true) * 1000), 'cards' => $cards, 'logos' => $logos];
    }
}
