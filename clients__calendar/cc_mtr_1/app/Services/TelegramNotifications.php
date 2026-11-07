<?php

namespace App\Services;

use App\Models\Client;
use App\Models\TelegramConfig;
use App\Models\TelegramDelivery;
use App\Models\TelegramDestination;
use App\Models\TelegramEvent;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class TelegramNotifications
{
    // Called inside the production transaction: no network request in the save.
    public function record(Client $client, User $actor, string $month, int $position, array $before, array $after): void
    {
        $config = TelegramConfig::find(1);
        if (!$config?->enabled || !$config->getRawOriginal('bot_token')) return;
        $rowChanges = [];
        foreach (['recorded_at', 'recording_name'] as $field) {
            $old = (string) ($before[$field] ?? '');
            $new = (string) ($after[$field] ?? '');
            if ($old !== $new) $rowChanges[$field] = ['before' => $old, 'after' => $new];
        }
        $statusChanged = false;
        foreach (['editing', 'posted', 'cancelled'] as $field) {
            if ((bool) ($before[$field] ?? false) !== (bool) $after[$field]) $statusChanged = true;
        }
        // No-op saves and hidden notes must not postpone a notification.
        if (!$rowChanges && !$statusChanged) return;
        $productionTeam = $config->notification_method === 'production_team';
        $mergeKey = $config->combine_changes ? ($productionTeam ? 'production_team:' : '').$client->id.':'.$month.':'.$position : null;
        $event = $mergeKey ? TelegramEvent::where('merge_key', $mergeKey)->latest('id')->lockForUpdate()->first() : null;
        $pending = $event ? TelegramDelivery::where('telegram_event_id', $event->id)->orderBy('id')->lockForUpdate()->get() : collect();
        // Once any recipient is claimed, attempted, or delivered, the entire
        // snapshot is immutable (including retries and multi-recipient sends).
        if ($pending->isEmpty() || $pending->contains(fn ($item) => $item->status !== 'pending' || $item->attempts > 0)) $event = null;
        $hasDate = !empty($after['recorded_at']);
        if (($config->date_condition === 'set' && !$hasDate) || ($config->date_condition === 'blank' && $hasDate)) {
            if ($event) foreach ($pending as $delivery) $delivery->update(['status' => 'cancelled', 'last_error' => 'Latest row no longer matches the recording date condition.']);
            return;
        }
        $changes = [];
        foreach (['editing', 'posted', 'cancelled'] as $field) {
            $old = (bool) ($before[$field] ?? false);
            $new = (bool) $after[$field];
            $rule = ($config->rules ?? TelegramConfig::defaults())[$field] ?? 'off';
            if ($old !== $new && ($rule === 'both' || ($rule === 'checked' && $new) || ($rule === 'unchecked' && !$new))) {
                $changes[$field] = ['before' => $old, 'after' => $new];
            }
        }
        $dateTrigger = $config->notify_date && isset($rowChanges['recorded_at']) && $hasDate;
        $xamTrigger = $config->notify_xam && isset($rowChanges['recording_name']);
        if (!$changes && !$dateTrigger && !$xamTrigger && !$event) return;
        $destinations = TelegramDestination::where('enabled', true)
            ->when($productionTeam, fn ($query) => $query->whereIn('id', $config->production_destination_ids ?? []))->get();
        if ($destinations->isEmpty()) return;
        $language = $config->active_template ?: 'en';
        $templates = $config->message_templates ?: TelegramMessageTemplate::templates($config->message_template);
        $template = $templates[$language] ?? $templates['en'];
        $payload = [
            'client' => $client->name, 'client_id' => $client->id, 'actor' => $actor->name,
            'telegram_usernames' => $actor->telegram_usernames ?? [],
            'xam_changed_at' => $after['xam_changed_at'] ?? null,
            'month' => $month, 'position' => $position, 'recording_name' => $after['recording_name'] ?? '',
            'recorded_at' => $after['recorded_at'] ?? null, 'changed_at' => now()->timezone('Asia/Baghdad')->format('Y-m-d H:i:s'),
            'changes' => $changes,
            'row_changes' => $rowChanges,
            'audit_history' => $productionTeam ? ($after['audit_history'] ?? []) : [],
            'statuses' => array_intersect_key($after, array_flip(['editing', 'posted', 'cancelled'])),
            'status_times' => array_intersect_key($after, array_flip(['editing_at', 'posted_at', 'cancelled_at'])),
            'message_template' => $productionTeam ? TelegramMessageTemplate::PRODUCTION_DEFAULT : ($config->message_templates ? $template['text'] : $config->message_template), 'language' => $productionTeam ? 'en' : $language, 'direction' => $productionTeam ? 'ltr' : $template['direction'],
            'silent' => $config->silent, 'disable_link_preview' => $config->disable_link_preview,
        ];
        if ($event) {
            $previous = $event->payload;
            foreach (['changes', 'row_changes'] as $group) {
                foreach ($previous[$group] ?? [] as $field => $change) {
                    $change['after'] = $group === 'changes' ? (bool) $after[$field] : (string) ($after[$field] ?? '');
                    $payload[$group][$field] = $change;
                }
            }
            // Keep the template/options selected when this batch began.
            foreach (['message_template', 'language', 'direction', 'silent', 'disable_link_preview'] as $field) {
                if (array_key_exists($field, $previous)) $payload[$field] = $previous[$field];
            }
            $event->update(['payload' => $payload]);
            foreach ($pending as $delivery) $delivery->update(['available_at' => now()->addSeconds((int) $config->delay_seconds)]);
        } else {
            $event = TelegramEvent::create(['kind' => $productionTeam ? 'production_team' : 'production', 'merge_key' => $mergeKey, 'payload' => $payload]);
            foreach ($destinations as $destination) $this->enqueue($event, $destination, (int) $config->delay_seconds);
        }
        if ((int) $config->delay_seconds === 0) {
            \Illuminate\Support\Facades\DB::afterCommit(function () {
                // Durable outbox first, fast attempt after the response; cron is the fallback.
                \Illuminate\Support\defer(fn () => \Illuminate\Support\Facades\Artisan::call('telegram:deliver', ['--limit' => 5]));
            });
        }
    }

    public function enqueue(TelegramEvent $event, TelegramDestination $destination, int $delay = 0): TelegramDelivery
    {
        return TelegramDelivery::firstOrCreate([
            'telegram_event_id' => $event->id, 'telegram_destination_id' => $destination->id,
        ], [
            'destination_name' => $destination->name, 'chat_id' => $destination->chat_id,
            'thread_id' => $destination->thread_id,
            'message_template' => $event->kind === 'test' ? null : $destination->savedTemplate?->template,
            'message_direction' => $event->kind === 'test' ? null : $destination->savedTemplate?->direction,
            'template_type' => $event->kind === 'test' ? ($event->payload['template_type'] ?? 'text') : ($destination->savedTemplate?->type ?? 'text'),
            'available_at' => now()->addSeconds($delay),
        ]);
    }

    public function markdown(array $payload): string
    {
        $escape = fn ($value) => str_replace(
            ['\\', '_', '*', '[', ']', '(', ')', '~', '`', '>', '#', '+', '-', '=', '|', '{', '}', '.', '!'],
            ['\\\\', '\\_', '\\*', '\\[', '\\]', '\\(', '\\)', '\\~', '\\`', '\\>', '\\#', '\\+', '\\-', '\\=', '\\|', '\\{', '\\}', '\\.', '\\!'],
            Str::limit((string) $value, 250, '…')
        );
        if (isset($payload['test'])) return "✅ *Viola Telegram connection test*\n".$escape($payload['test']);
        $lines = ['🎬 *Production status updated*', '', '*Client:* '.$escape($payload['client']),
            '*Plan:* '.$escape($payload['month']).' · *Row:* '.$payload['position'],
            '*Recording:* '.$escape($payload['recording_name'] ?: 'Not filled'),
            '*Recording date:* '.$escape($payload['recorded_at'] ?: 'Not selected'),
            '*Changed by:* '.$escape($payload['actor']), '*Changed at:* '.$escape($payload['changed_at']).' \(Asia/Baghdad\)', ''];
        foreach ($payload['changes'] as $field => $change) {
            $label = ['editing' => 'Edited', 'posted' => 'Posted', 'cancelled' => 'Canceled'][$field];
            $lines[] = '*'.$label.':* '.($change['before'] ? '✅ Checked' : '⬜ Unchecked').' → '.($change['after'] ? '✅ Checked' : '⬜ Unchecked');
        }
        foreach ($payload['row_changes'] ?? [] as $field => $change) {
            $lines[] = '*'.($field === 'recorded_at' ? 'Recording date' : 'XAM').':* '.$escape($change['before'] ?: '——').' → '.$escape($change['after'] ?: '——');
        }
        $lines[] = '';
        $lines[] = $escape(rtrim(config('app.url'), '/').'/production-team/'.$payload['client_id'].'?month='.$payload['month']);
        return implode("\n", $lines);
    }

    public function message(array $payload): array
    {
        if (($payload['_event_kind'] ?? null) === 'production_team') {
            $template = $payload['message_template'] ?? TelegramMessageTemplate::PRODUCTION_DEFAULT;
            return ['text' => app(TelegramMessageTemplate::class)->render($template, $payload), 'parse_mode' => 'HTML'];
        }
        if (isset($payload['message_template']) && $payload['message_template'] !== '') {
            return ['text' => app(TelegramMessageTemplate::class)->render($payload['message_template'], $payload), 'parse_mode' => 'HTML'];
        }
        return ['text' => $this->markdown($payload), 'parse_mode' => 'MarkdownV2'];
    }

    public function textWithLogo(TelegramDelivery $delivery, array $payload, string $token): array
    {
        if ($delivery->message_template !== null) {
            $payload['message_template'] = $delivery->message_template;
            $payload['direction'] = $delivery->message_direction ?? 'ltr';
        }
        // Render before sending text, so a rendering failure does not leave half a pair.
        try {
            $bytes = app(TelegramGraphicTemplate::class)->banner($payload);
        } catch (\Throwable $exception) {
            return ['ok' => false, 'code' => 0, 'retry_after' => 60, 'error' => 'Logo banner rendering failed.'];
        }
        $base = ['chat_id' => $delivery->chat_id, 'disable_notification' => (bool) ($payload['silent'] ?? false)];
        if ($delivery->thread_id) $base['message_thread_id'] = $delivery->thread_id;
        if (!$delivery->text_sent_at) {
            $message = $this->message($payload);
            if ($delivery->event->kind === 'test') $message['text'] = "TEST — Text + Logo preview\n\n".$message['text'];
            if (mb_strlen(strip_tags($message['text'])) > 4096) return ['ok' => false, 'code' => 400, 'retry_after' => 60, 'error' => 'Text exceeds Telegram message length limit.'];
            $result = $this->request($token, 'sendMessage', array_merge($base, $message, ['link_preview_options' => ['is_disabled' => $payload['disable_link_preview'] ?? true]]));
            if (!$result['ok']) return $result;
            // If the image fails later, retries send only the image, not this text again.
            $delivery->update(['text_sent_at' => now()]);
        }
        return $this->request($token, 'sendPhoto', array_merge($base, ['_photo_bytes' => $bytes]));
    }

    // Never let HTTP exceptions containing the token-bearing URL escape or enter logs.
    public function request(string $token, string $method, array $data = []): array
    {
        try {
            $request = Http::connectTimeout(5)->timeout(12);
            if ($method === 'sendPhoto' && isset($data['_photo_bytes'])) {
                $request = $request->attach('photo', $data['_photo_bytes'], 'production-update.png');
                unset($data['_photo_bytes']);
                foreach ($data as $key => $value) if (is_bool($value)) $data[$key] = $value ? 'true' : 'false';
            }
            $response = $request->post('https://api.telegram.org/bot'.$token.'/'.$method, $data);
            if ($response->successful() && $response->json('ok') === true) return ['ok' => true, 'result' => $response->json('result')];
            $code = (int) ($response->json('error_code') ?? $response->status());
            $description = strtolower((string) $response->json('description', ''));
            $badRequest = str_contains($description, 'chat not found')
                ? 'Chat not found. Private recipient must open the bot and press Start; verify the numeric chat ID.'
                : (str_contains($description, 'parse entities') ? 'Telegram rejected message formatting. Contact the administrator.' : 'Destination/topic invalid or message rejected. Verify chat ID and bot permissions.');
            return ['ok' => false, 'code' => $code, 'retry_after' => min(86400, max(60, (int) $response->json('parameters.retry_after', 60))),
                'error' => match ($code) {
                    401 => 'Bot token rejected. Replace it in settings.',
                    403 => 'Bot blocked or missing permission in this destination.',
                    400 => $badRequest,
                    429 => 'Telegram rate limit. Delivery will retry later.',
                    default => 'Telegram service unavailable. Delivery will retry later.',
                }];
        } catch (\Throwable $exception) {
            return ['ok' => false, 'code' => 0, 'retry_after' => 60, 'error' => 'Telegram connection unavailable. Delivery will retry later.'];
        }
    }
}
