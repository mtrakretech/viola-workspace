<?php

namespace App\Support;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\Setting;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class ReminderDelivery
{
    // Called inside the reminder row's delivery transaction. Push must wait for commit.
    public static function send(int $creator, int $recipient, string $client, string $note, string $employee, string $remindAt, ?string $clientLogoUrl = null): void
    {
        $user = \App\Models\User::find($recipient);
        if (!$user?->is_active) return;
        if (now('Asia/Baghdad')->isFriday() || (!$user->isClient() && !config('services.workspace_support.staff_automation'))) return;
        $now = now();
        $scheduled = Carbon::parse($remindAt, config('app.timezone'))->setTimezone('Asia/Baghdad');
        $placeholders = [
            '{client}' => DailyStaffNotifications::isolate($client), '{note}' => DailyStaffNotifications::isolate($note), '{employee}' => DailyStaffNotifications::isolate(DailyStaffNotifications::firstName($employee)), '{name}' => DailyStaffNotifications::isolate(DailyStaffNotifications::firstName($user->name)),
            '{date}' => $scheduled->format('Y-m-d'), '{time}' => $scheduled->format('H:i'),
        ];
        $title = Setting::get('reminder_notification_title', 'بیرخستنەوە 🔔');
        if (str_starts_with($title, 'Calendar reminder')) $title = 'بیرخستنەوە 🔔';
        $sound = Setting::get('reminder_notification_sound', 'chime');
        $notice = DB::table('workspace_announcements')->insertGetId([
            'created_by' => $creator,
            'client_logo_url' => $clientLogoUrl,
            'title' => strtr($title, $placeholders),
            'body' => 'سڵاو '.\App\Support\DailyStaffNotifications::isolate(DailyStaffNotifications::firstName($user->name)).'، بیرخستنەوەت هەیە: '.strtr(Setting::get('reminder_notification_message', '{client} · {note}'), $placeholders),
            'action_url' => route('dashboard', [], false),
            'audience' => 'task-update',
            'sound' => in_array($sound, ['chime', 'bell', 'ping', 'silent'], true) ? $sound : 'chime',
            'recipient_count' => 1, 'created_at' => $now, 'updated_at' => $now,
        ]);
        DB::table('workspace_announcement_recipients')->insert([
            'announcement_id' => $notice, 'user_id' => $recipient,
            'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now,
        ]);
        if (filter_var(Setting::get('reminder_notification_push', '1'), FILTER_VALIDATE_BOOLEAN)
            && DB::table('workspace_push_keys')->where('id', 1)->exists()) {
            foreach (DB::table('workspace_push_subscriptions')->where('user_id', $recipient)->pluck('id') as $device) {
                DeliverWorkspaceWebPush::dispatch($device, $recipient, $notice)->afterCommit();
            }
        }
    }
}
