<?php

namespace App\Console\Commands;

use App\Models\TelegramConfig;
use App\Models\TelegramDelivery;
use App\Models\TelegramDestination;
use App\Services\TelegramNotifications;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class DeliverTelegramNotifications extends Command
{
    protected $signature = 'telegram:deliver {--limit=20}';
    protected $description = 'Deliver queued Telegram notifications with bounded retries';

    public function handle(TelegramNotifications $telegram): int
    {
        $lock = Cache::lock('telegram-delivery-worker', 300);
        if (!$lock->get()) return self::SUCCESS;
        try {
            $config = TelegramConfig::find(1);
            if (!$config) return self::SUCCESS;
            $config->update(['worker_heartbeat' => now()]);
            if (!$config->getRawOriginal('bot_token')) return self::SUCCESS;
            $token = $config->bot_token;
            TelegramDelivery::where('status', 'sending')->where('claimed_at', '<', now()->subMinutes(5))
                ->update(['status' => 'pending', 'available_at' => now(), 'claimed_at' => null]);
            $limit = min(20, max(1, (int) $this->option('limit')));
            $deadline = microtime(true) + 15;
            for ($i = 0; $i < $limit; $i++) {
                if (microtime(true) >= $deadline) break;
                $delivery = DB::transaction(function () use ($config) {
                    $item = TelegramDelivery::where('status', 'pending')->where('available_at', '<=', now())
                        ->when(!$config->enabled, fn ($query) => $query->whereHas('event', fn ($event) => $event->where('kind', 'test')))
                        ->orderBy('id')->lockForUpdate()->first();
                    if (!$item) return null;
                    if ($item->attempts >= $config->max_attempts) {
                        $item->update(['status' => 'failed', 'last_error' => 'Retry limit reached.']);
                        return $item;
                    }
                    $item->update(['status' => 'sending', 'claimed_at' => now(), 'attempts' => $item->attempts + 1]);
                    return $item;
                });
                if (!$delivery) break;
                if ($delivery->status === 'failed') continue;
                $destination = TelegramDestination::find($delivery->telegram_destination_id);
                if (!$destination?->enabled) {
                    $delivery->update(['status' => 'cancelled', 'last_error' => 'Destination disabled or removed.']);
                    continue;
                }
                $payload = $delivery->event->payload;
                $payload['_event_kind'] = $delivery->event->kind;
                if ($delivery->template_type === 'text_logo') {
                    $result = $telegram->textWithLogo($delivery, $payload, $token);
                } elseif ($delivery->template_type === 'graphic') {
                    try {
                        $bytes = app(\App\Services\TelegramGraphicTemplate::class)->render($payload, $delivery->message_template ?: ($payload['message_template'] ?? \App\Services\TelegramGraphicTemplate::DEFAULT));
                        $photo = ['chat_id' => $delivery->chat_id, '_photo_bytes' => $bytes, 'disable_notification' => (bool) ($payload['silent'] ?? false)];
                        if ($delivery->thread_id) $photo['message_thread_id'] = $delivery->thread_id;
                        if ($delivery->event->kind === 'test') $photo['caption'] = 'TEST — Graphic Template preview. No production data changed.';
                        $result = $telegram->request($token, 'sendPhoto', $photo);
                    } catch (\Throwable $exception) {
                        $result = ['ok' => false, 'code' => 0, 'retry_after' => 60, 'error' => 'Graphic rendering failed. Check client logo and server image support.'];
                    }
                } else {
                if ($delivery->message_template !== null) {
                    $payload['message_template'] = $delivery->message_template;
                    $payload['direction'] = $delivery->message_direction ?? 'ltr';
                }
                $message = $telegram->message($payload);
                if (mb_strlen(strip_tags($message['text'])) > 4096) {
                    $delivery->update(['status' => 'failed', 'last_error' => 'Rendered message exceeds Telegram’s 4096-character limit. Shorten the template.', 'claimed_at' => null]);
                    continue;
                }
                $data = array_merge(['chat_id' => $delivery->chat_id, 'disable_notification' => (bool) ($payload['silent'] ?? false), 'link_preview_options' => ['is_disabled' => $payload['disable_link_preview'] ?? true]], $message);
                if ($delivery->thread_id) $data['message_thread_id'] = $delivery->thread_id;
                $result = $telegram->request($token, 'sendMessage', $data);
                }
                if ($result['ok']) {
                    $delivery->update(['status' => 'sent', 'sent_at' => now(), 'claimed_at' => null, 'last_error' => null]);
                } else {
                    $permanent = in_array($result['code'], [400, 401, 403]) || $delivery->attempts >= $config->max_attempts;
                    $delay = max($result['retry_after'], min(3600, 60 * 2 ** ($delivery->attempts - 1)));
                    $delivery->update(['status' => $permanent ? 'failed' : 'pending', 'last_error' => $result['error'], 'claimed_at' => null, 'available_at' => now()->addSeconds($delay)]);
                    if ($result['code'] === 429 || $result['code'] === 401) break;
                }
                usleep(100000);
            }
            return self::SUCCESS;
        } finally { $lock->release(); }
    }
}
