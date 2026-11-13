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
