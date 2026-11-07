<?php

namespace App\Console\Commands;

use App\Models\TelegramConfig;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;

class WorkTelegramNotifications extends Command
{
    protected $signature = 'telegram:work {--seconds=55}';
    protected $description = 'Short-running Telegram sender supporting second-based delays on shared hosting';

    public function handle(): int
    {
        $lock = Cache::lock('telegram-timed-worker', 120);
        if (!$lock->get()) return self::SUCCESS;
        try {
            $config = TelegramConfig::find(1);
            if (!$config) return self::SUCCESS;
            $config->update(['worker_heartbeat' => now()]);
            if (!$config->getRawOriginal('bot_token')) return self::SUCCESS;
            if (!$config->enabled) {
                Artisan::call('telegram:deliver', ['--limit' => 5]);
                return self::SUCCESS;
            }
            $deadline = microtime(true) + min(55, max(1, (int) $this->option('seconds')));
            do {
                Artisan::call('telegram:deliver', ['--limit' => 5]);
                if (microtime(true) + 2 >= $deadline) break;
                sleep(2);
                $config->refresh();
                if (!$config->enabled || !$config->getRawOriginal('bot_token')) break;
            } while (microtime(true) < $deadline);
            return self::SUCCESS;
        } finally { $lock->release(); }
    }
}
