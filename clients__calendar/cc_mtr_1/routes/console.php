<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Schedule::command('telegram:work --seconds=55')->everyMinute()->withoutOverlapping(2);
Schedule::command('queue:work workspace-push --queue=workspace-push --stop-when-empty --max-time=50 --timeout=25 --sleep=1')
    ->everyMinute()->withoutOverlapping(5)->runInBackground();

Artisan::command('workspace:push-setup {subject : Contact mailto: address or HTTPS workspace URL}', function () {
    $subject = $this->argument('subject');
    $email = str_starts_with($subject, 'mailto:') ? substr($subject, 7) : '';
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) && !(str_starts_with($subject, 'https://') && filter_var($subject, FILTER_VALIDATE_URL))) {
        $this->error('Use a valid mailto: contact or HTTPS URL.');
        return 1;
    }
    $keys = \Minishlink\WebPush\VAPID::createVapidKeys();
    \Illuminate\Support\Facades\DB::table('workspace_push_keys')->insertOrIgnore([
        'id' => 1, 'public_key' => $keys['publicKey'],
        'private_key' => \Illuminate\Support\Facades\Crypt::encryptString($keys['privateKey']),
        'subject' => $subject,
    ]);
    \Illuminate\Support\Facades\DB::table('workspace_push_keys')->where('id', 1)->update(['subject' => $subject]);
    $this->info('Workspace Web Push is configured. Existing keys were preserved.');
    return 0;
})->purpose('Set up a persistent Web Push key pair without printing private keys');

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('logos:display', function () {
    $disk = \Illuminate\Support\Facades\Storage::disk('public');
    foreach (['clients', 'settings'] as $directory) {
        foreach ($disk->files($directory) as $path) {
            \App\Support\DisplayLogo::generate($path);
            $this->line($path);
        }
    }
    \App\Models\Setting::clearCache();
})->purpose('Generate small display logos without modifying original uploads');

Artisan::command('workspace:task-reminders', function () {
    \Illuminate\Support\Facades\DB::table('task_reminders')->where('remind_at', '<=', now())->orderBy('id')->pluck('id')->each(function ($id) {
        \Illuminate\Support\Facades\DB::transaction(function () use ($id) {
            $reminder = \Illuminate\Support\Facades\DB::table('task_reminders')->where('id', $id)->lockForUpdate()->first();
            if (!$reminder || \Carbon\Carbon::parse($reminder->remind_at)->isFuture()) return;
            $user = \App\Models\User::find($reminder->user_id);
            $task = $user?->scopeWorkspaceTasks(\App\Models\Task::query(), includeProductionOverview: true)->with('client')->find($reminder->task_id);
            if ($user && $user->is_active && $task) {
                $now = now();
                $notice = \Illuminate\Support\Facades\DB::table('workspace_announcements')->insertGetId(['created_by' => $user->id, 'title' => 'Task reminder', 'body' => 'Reminder: '.($task->client?->name ?? 'Your task'), 'action_url' => '/clients-calendar/dashboard', 'audience' => 'task-update', 'sound' => 'silent', 'recipient_count' => 1, 'created_at' => $now, 'updated_at' => $now]);
                \Illuminate\Support\Facades\DB::table('workspace_announcement_recipients')->insert(['announcement_id' => $notice, 'user_id' => $user->id, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now]);
                if (\Illuminate\Support\Facades\DB::table('workspace_push_keys')->where('id', 1)->exists()) {
                    foreach (\Illuminate\Support\Facades\DB::table('workspace_push_subscriptions')->where('user_id', $user->id)->pluck('id') as $device) \App\Jobs\DeliverWorkspaceWebPush::dispatch($device, $user->id, $notice)->afterCommit();
                }
            }
            \Illuminate\Support\Facades\DB::table('task_reminders')->where('id', $id)->delete();
        });
    });
    \Illuminate\Support\Facades\DB::table('calendar_reminders')->whereNull('delivered_at')->where('remind_at', '<=', now())->orderBy('id')->pluck('id')->each(function ($id) {
        \Illuminate\Support\Facades\DB::transaction(function () use ($id) {
            $reminder = \Illuminate\Support\Facades\DB::table('calendar_reminders')->where('id', $id)->lockForUpdate()->first();
            if (!$reminder || $reminder->delivered_at || \Carbon\Carbon::parse($reminder->remind_at)->isFuture()) return;
            $recipient = \App\Models\User::find($reminder->user_id);
            $client = \App\Models\Client::find($reminder->client_id);
            $now = now();
            if ($recipient?->is_active && !$recipient->isClient() && $client) {
                $notice = \Illuminate\Support\Facades\DB::table('workspace_announcements')->insertGetId(['created_by' => $reminder->created_by, 'title' => 'Calendar reminder', 'body' => $client->name.' · '.$reminder->note, 'action_url' => '/clients-calendar/dashboard', 'audience' => 'task-update', 'sound' => 'silent', 'recipient_count' => 1, 'created_at' => $now, 'updated_at' => $now]);
                \Illuminate\Support\Facades\DB::table('workspace_announcement_recipients')->insert(['announcement_id' => $notice, 'user_id' => $recipient->id, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now]);
                if (\Illuminate\Support\Facades\DB::table('workspace_push_keys')->where('id', 1)->exists()) {
                    foreach (\Illuminate\Support\Facades\DB::table('workspace_push_subscriptions')->where('user_id', $recipient->id)->pluck('id') as $device) \App\Jobs\DeliverWorkspaceWebPush::dispatch($device, $recipient->id, $notice)->afterCommit();
                }
            }
            \Illuminate\Support\Facades\DB::table('calendar_reminders')->where('id', $id)->update(['delivered_at' => $now, 'updated_at' => $now]);
        });
    });
});
Schedule::command('workspace:task-reminders')->everyMinute()->withoutOverlapping();
