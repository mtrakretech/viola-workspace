<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Schedule::command('telegram:work --seconds=55')->everyMinute()->withoutOverlapping(2);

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
