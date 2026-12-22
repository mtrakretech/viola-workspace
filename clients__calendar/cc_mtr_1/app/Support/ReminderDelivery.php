<?php

namespace App\Support;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\Setting;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class ReminderDelivery
{
    // Called inside the reminder row's delivery transaction. Push must wait for commit.
    public static function send(int $creator, int $recipient, string $client, string $note, string $employee, string $remindAt, ?string $clientLogoUrl = null, string $event = 'due'): void
    {
        $user = \App\Models\User::find($recipient);
        if (!$user?->is_active || $user->isClient()) return;

        $now = now();
        $scheduled = Carbon::parse($remindAt, config('app.timezone'))->setTimezone('Asia/Baghdad');
        $placeholders = [
            '{client}' => DailyStaffNotifications::isolate($client), '{note}' => DailyStaffNotifications::isolate($note), '{employee}' => DailyStaffNotifications::isolate(DailyStaffNotifications::firstName($employee)), '{name}' => DailyStaffNotifications::isolate(DailyStaffNotifications::firstName($user->name)),
            '{date}' => $scheduled->format('d M Y'), '{time}' => $scheduled->format('H:i'),
        ];
        $title = Setting::get('reminder_notification_title', '🔔 Reminder');
        if (str_starts_with($title, 'Calendar reminder')) $title = '🔔 Reminder';
        if ($event === 'overdue') $title = '⏰ ڕیمایندەرەکەت تەواو نەکراوە';
        $sound = Setting::get('reminder_notification_sound', 'chime');
        $notice = DB::table('workspace_announcements')->insertGetId([
            'created_by' => $creator,
            'client_logo_url' => $clientLogoUrl,
            'title' => $event === 'created' ? '🔔 ئاگاداریی نوێ' : strtr($title, $placeholders),
            'body' => $event === 'overdue' ? self::overdueBody($user->name, $client, $note, $scheduled) : "\u{200F}".'سڵاو '.DailyStaffNotifications::isolate(DailyStaffNotifications::firstName($user->name)).'، '.($event === 'created'
                ? DailyStaffNotifications::isolate('Reminder').'ێکی نوێت بۆ زیاد کرا بۆ '.DailyStaffNotifications::isolate($client).'.'
                : ($event === 'completed' ? DailyStaffNotifications::isolate('Reminder').'ەکەت تەواو کرا.' : 'بیرت نەچێت، ٣٠ خولەک ماوە بۆ کاتی '.DailyStaffNotifications::isolate('Reminder').'ەکەت.')).($event === 'created' ? '' : ($event === 'due' ? PHP_EOL.DailyStaffNotifications::isolate($client.' · '.$scheduled->format('H:i')) : PHP_EOL.strtr(Setting::get('reminder_notification_message', '{client} · {note}'), $placeholders).PHP_EOL.'کاتەکەی: '.DailyStaffNotifications::isolate($scheduled->format('d M Y · H:i')))),
            'action_url' => route('dashboard', [], false).'#reminder-'.$event,
            'audience' => 'task-update',
            'sound' => in_array($sound, ['chime', 'bell', 'ping', 'silent'], true) ? $sound : 'chime',
            'recipient_count' => 1, 'created_at' => $now, 'updated_at' => $now,
        ]);
        DB::table('workspace_announcement_recipients')->insert([
            'announcement_id' => $notice, 'user_id' => $recipient,
            'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now,
        ]);
        if ($event !== 'completed' && !app()->environment('local') && filter_var(Setting::get('reminder_notification_push', '1'), FILTER_VALIDATE_BOOLEAN)
            && DB::table('workspace_push_keys')->where('id', 1)->exists()) {
            foreach (DB::table('workspace_push_subscriptions')->where('user_id', $recipient)->pluck('id') as $device) {
                DeliverWorkspaceWebPush::dispatch($device, $recipient, $notice)->afterCommit();
            }
        }
    }

    // Asks again, once an hour, until the person presses Done.
    private static function overdueBody(string $name, string $client, string $note, Carbon $scheduled): string
    {
        $hours = max(1, (int) floor(abs($scheduled->diffInHours(now()))));
        $count = strtr((string) ($hours < 24 ? $hours : intdiv($hours, 24)), array_combine(range(0, 9), ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']));
        $reminder = DailyStaffNotifications::isolate('Reminder');
        return "\u{200F}".'سڵاو '.DailyStaffNotifications::isolate(DailyStaffNotifications::firstName($name)).'، '
            .$count.($hours < 24 ? ' کاتژمێر' : ' ڕۆژ').' بەسەر کاتی '.$reminder.'ەکەتدا تێپەڕیوە و هێشتا تەواو نەکراوە.'
            .PHP_EOL.DailyStaffNotifications::isolate($client.' · '.\Illuminate\Support\Str::limit($note, 80))
            .PHP_EOL.'ئەگەر تەواوت کردووە، تکایە '.DailyStaffNotifications::isolate('Done').' دابگرە ✅';
    }
}
