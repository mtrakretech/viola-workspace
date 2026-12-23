<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Carbon;

/** Notices when the reminder job stops. On 2026-12-23 a killed run kept its lock and nobody was reminded for 15 hours. */
final class ReminderHealth
{
    private const KEY = 'reminders:last-run';
    private const MINUTES = 10;

    public static function beat(): void
    {
        Cache::forever(self::KEY, now()->timestamp);
    }

    /** Asked by the scheduler and by Home, so it is noticed even when the whole scheduler is down. */
    public static function check(): void
    {
        rescue(function () {
            $last = Cache::get(self::KEY);
            if (!$last) { self::beat(); return; }
            if ($last > now()->subMinutes(self::MINUTES)->timestamp) return;
            ErrorAlert::report(new \RuntimeException('Reminder notifications stopped. Last run: '.Carbon::createFromTimestamp($last, 'Asia/Baghdad')->format('j M H:i').'.'));
        }, report: false);
    }
}
