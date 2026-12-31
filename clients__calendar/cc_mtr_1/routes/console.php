<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Schedule::command('telegram:work --seconds=55')->everyMinute()->withoutOverlapping(2);
foreach (['apple','android','web'] as $platform) {
    $queues='workspace-push-'.$platform.($platform==='web'?',workspace-push':'');
    // A shift lasts longer than two rounds, so no alert waits for the next one. The host locks each round until everything it
    // started has let go of the lock (number 3), so a worker lets go at once: the reminders come from the same rounds.
    Schedule::exec('exec 3>&- 4>&- 5>&-; '.Illuminate\Console\Application::formatCommandString('queue:work workspace-push --queue='.$queues.' --max-time=175 --timeout=25 --sleep=0.25'))
        ->everyMinute()->runInBackground();
}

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
                \App\Support\ReminderDelivery::send($user->id, $user->id, $task->client?->name ?? $task->external_name ?? 'Your task', $task->notes ?? '', $user->name, $reminder->remind_at, $task->client?->main_logo_url);
                \App\Support\ReminderHistory::close((object) ['user_id' => $user->id, 'created_by' => $user->id, 'client_id' => $task->client_id, 'subject_name' => $task->external_name ?? 'Your task', 'note' => $task->notes, 'remind_at' => $reminder->remind_at, 'created_at' => $reminder->created_at], 'sent', null);
            }
            \Illuminate\Support\Facades\DB::table('task_reminders')->where('id', $id)->delete();
        });
    });
    \Illuminate\Support\Facades\DB::table('calendar_reminders')->whereNull('delivered_at')->where('remind_at', '<=', now()->addMinutes(30))->orderBy('id')->pluck('id')->each(function ($id) {
        \Illuminate\Support\Facades\DB::transaction(function () use ($id) {
            $reminder = \Illuminate\Support\Facades\DB::table('calendar_reminders')->where('id', $id)->lockForUpdate()->first();
            if (!$reminder || $reminder->delivered_at || \Carbon\Carbon::parse($reminder->remind_at)->subMinutes(30)->isFuture()) return;
            $recipient = \App\Models\User::find($reminder->user_id);
            $client = \App\Models\Client::find($reminder->client_id);
            $now = now();
            if ($recipient?->is_active && (($client && $client->is_active) || (!$reminder->client_id && $reminder->subject_name))) {
                \App\Support\ReminderDelivery::send($reminder->created_by, $recipient->id, $client?->name ?? $reminder->subject_name, $reminder->note, $recipient->name, $reminder->remind_at, $client?->main_logo_url);
            }
            \Illuminate\Support\Facades\DB::table('calendar_reminders')->where('id', $id)->update(['delivered_at' => $now, 'updated_at' => $now]);
        });
    });
    \App\Support\ReminderHealth::beat();
    // The iPhone's Dynamic Island and Lock Screen. A problem there must never stop the reminders themselves.
    try { \App\Support\LiveActivities::sync(); } catch (\Throwable $error) { report($error); }
    try { \App\Support\AndroidReminders::sync(); } catch (\Throwable $error) { report($error); }
    // Still not done two hours after its time: ask again every hour. delivered_at holds the last time we asked.
    // Nobody is asked again between midnight and 8 in the morning.
    if (now('Asia/Baghdad')->hour < 8) return;
    $late = fn () => \Illuminate\Support\Facades\DB::table('calendar_reminders')->where('remind_at', '<=', now()->subHours(2))->where('delivered_at', '<=', now()->subHour());
    $late()->orderBy('id')->pluck('id')->each(function ($id) use ($late) {
        \Illuminate\Support\Facades\DB::transaction(function () use ($id, $late) {
            // Checked again under the lock, so a reminder finished meanwhile is not sent.
            $reminder = $late()->where('id', $id)->lockForUpdate()->first();
            if (!$reminder) return;
            $recipient = \App\Models\User::find($reminder->user_id);
            $client = \App\Models\Client::find($reminder->client_id);
            if ($recipient?->is_active && (($client && $client->is_active) || (!$reminder->client_id && $reminder->subject_name))) {
                \App\Support\ReminderDelivery::send($reminder->created_by, $recipient->id, $client?->name ?? $reminder->subject_name, $reminder->note, $recipient->name, $reminder->remind_at, $client?->main_logo_url, 'overdue');
            }
            \Illuminate\Support\Facades\DB::table('calendar_reminders')->where('id', $id)->update(['delivered_at' => now(), 'updated_at' => now()]);
        });
    });
});
// Each run is a new process and database connection, and the host caps new connections per second.
// The lock ends by itself after 2 minutes: the default is 24 hours, so one killed run stopped all reminders for a day.
Schedule::command('workspace:task-reminders')->everyTenSeconds()->withoutOverlapping(2);
Schedule::call(fn () => \App\Support\ReminderHealth::check())->everyFiveMinutes()->name('reminder-health');

Artisan::command('workspace:daily-staff-notifications', function () {
    $this->info('Scheduled campaigns sent: '.\App\Support\DailyStaffNotifications::run());
});
Schedule::command('workspace:daily-staff-notifications')->everyMinute()->withoutOverlapping(5);

// Calendar-month retention; the feed also enforces the cutoff between runs.
Artisan::command('activity:prune', function () {
    $cutoff = now()->subMonthsNoOverflow(2);
    $expired = \App\Models\ActivityLog::where('created_at', '<', $cutoff)->get(['id', 'metadata']);
    $paths = $expired->flatMap(fn ($log) => collect($log->metadata['files'] ?? [])->pluck('path'))->unique();
    $count = \App\Models\ActivityLog::where('created_at', '<', $cutoff)->delete();
    foreach ($paths as $path) {
        if (preg_match('~^activity-archive/\d{4}-\d{2}-\d{2}/[a-f0-9]{64}$~', $path)
            && !\App\Models\ActivityLog::where('metadata', 'like', '%'.basename($path).'%')->exists())
            \Illuminate\Support\Facades\Storage::disk('local')->delete($path);
    }
    foreach (\Illuminate\Support\Facades\Storage::disk('local')->directories('activity-archive') as $directory) {
        $day = basename($directory);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $day) && $day < $cutoff->format('Y-m-d'))
            \Illuminate\Support\Facades\Storage::disk('local')->deleteDirectory($directory);
    }
    $this->info("Removed {$count} expired activity records.");
})->purpose('Remove activity records and archived attachments after two months');
Schedule::command('activity:prune')->hourly()->withoutOverlapping(30);

Artisan::command('stories:prune', function () {
    \App\Support\StoryMusic::prune();
    $this->info('Removed old and unfinished stories: '.\App\Support\StoryMedia::prune());
})->purpose('Remove stories that left the archive after a week, unfinished stories, abandoned uploads and unused songs');
Schedule::command('stories:prune')->hourly()->withoutOverlapping(30);

Schedule::call(fn () => \App\Support\ChatFiles::prune())->hourly()->name('chat-uploads')->withoutOverlapping();

Artisan::command('chat-files:work {--seconds=175}', function () {
    \App\Support\ChatVault::work((float) $this->option('seconds'));
})->purpose('Prepare big videos, copy chat files to the outside store and clear the shelf');
// It ends by itself as soon as nothing is left to do, and its own lock keeps a second one away. It lets go of the lock of the host, as above.
Schedule::exec('exec 3>&- 4>&- 5>&-; '.Illuminate\Console\Application::formatCommandString('chat-files:work'))->everyMinute()->runInBackground()
    ->when(fn () => rescue(fn () => \App\Support\ChatVault::isReady() || \App\Support\ChatUploads::isAnyWaiting(), false));

Artisan::command('chat-files:copy-old {--seconds=3000}', function () {
    if (!\App\Support\ChatVault::isReady()) { $this->error('The outside store is not set up.'); return 1; }
    [$new, $lost] = \App\Support\ChatVault::keepOld();
    $this->info("Files that were not in the store yet: $new. Not on the shelf any more: $lost.");
    if (!\App\Support\ChatVault::work((float) $this->option('seconds'), true)) { $this->error('Another worker is busy. Try again in three minutes.'); return 1; }
    foreach ($counts = \App\Support\ChatVault::counts() as $status => $count) $this->line("$status: $count");
    $isDone = !$lost && !array_diff_key($counts, ['checked' => 1]);
    $this->info($isDone ? 'Every file has a checked copy. Nothing was deleted.' : 'Not every file has a copy yet. Nothing was deleted. Run this again to go on.');
    return $isDone ? 0 : 1;
})->purpose('Copy the chat files that exist now to the outside store and check them; deletes nothing');

Artisan::command('chat-files:bring-back', function () {
    if (config('services.chat_files.clear')) { $this->error('Switch CHAT_FILES_CLEAR off first, or the files leave again.'); return 1; }
    $away = \App\Support\ChatVault::awayFiles();
    $this->info($away->count().' files to bring back, '.\App\Support\ChatVault::megabytes((int) $away->sum('bytes')).'.');
    if ($words = \App\Support\ChatVault::noRoomFor((int) $away->sum('bytes'))) { $this->error($words); return 1; }
    $failed = 0;
    foreach ($away as $one) if (!\App\Support\ChatVault::bringBack($one)) $failed++;
    $this->info('Back and compared: '.($away->count() - $failed).'. Failed: '.$failed.'.');
    return $failed ? 1 : 0;
})->purpose('Fetch every chat file from the outside store back to the shelf and compare it');

Artisan::command('chat-files:report', function () {
    foreach (\App\Support\ChatVault::report() as $name => $value) $this->line("$name: $value");
})->purpose('Counts, sizes and errors of the chat files, without names');

Artisan::command('workspace:section-updates', function () {
    $this->info('New logo briefs: '.\App\Support\LogoBriefUpdates::scan());
});
Schedule::command('workspace:section-updates')->everyMinute()->withoutOverlapping(5);

// Only pages whose switch is on in Bio Link > Insights. Days 1 to 3 cover a Friday or a failed hour; each page is sent once.
Artisan::command('bio:summaries', function () {
    $this->info('Bio Link summaries sent: '.\App\Support\BioSummaries::run());
})->purpose('Send clients last month\'s numbers of their Bio Link page');
Schedule::command('bio:summaries')->cron('5 10-18 1-3 * *')->timezone('Asia/Baghdad')->skip(fn () => now('Asia/Baghdad')->isFriday())->withoutOverlapping(10);

Schedule::call(fn () => \Illuminate\Support\Facades\DB::table('workspace_push_deliveries')->where('created_at','<',now()->subDays(30))->delete())->daily()->name('workspace-push-log-retention')->withoutOverlapping();
