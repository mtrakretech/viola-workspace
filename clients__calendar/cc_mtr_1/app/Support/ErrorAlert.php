<?php

namespace App\Support;

use App\Models\TelegramConfig;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Sends a short Telegram message about a new server error to ONE private chat
 * (ERROR_ALERT_TELEGRAM_CHAT_ID), using the workspace bot. Nobody else gets it.
 * The same error is sent at most once an hour, and at most 20 alerts an hour in total.
 * Off unless the chat id is set; never runs outside production.
 */
class ErrorAlert
{
    public static function report(Throwable $error): void
    {
        $chat = config('services.error_alerts.chat_id');
        if (!$chat || !app()->environment('production')) return;
        if ($error instanceof \Symfony\Component\HttpKernel\Exception\HttpExceptionInterface && $error->getStatusCode() < 500) return;
        if ($error instanceof \Illuminate\Validation\ValidationException || $error instanceof \Illuminate\Auth\AuthenticationException
            || $error instanceof \Illuminate\Session\TokenMismatchException || $error instanceof \Illuminate\Auth\Access\AuthorizationException) return;

        $file = str_replace(base_path().'/', '', $error->getFile()).':'.$error->getLine();
        $fingerprint = 'error-alert:'.sha1(get_class($error).$file);
        try {
            if (!Cache::add($fingerprint, 1, 3600)) return;
            $hour = 'error-alert-count:'.now()->format('YmdH');
            Cache::add($hour, 0, 3700);
            if (Cache::increment($hour) > 20) return;
        } catch (Throwable) { return; }

        $request = app()->runningInConsole() ? null : request();
        $text = "⚠️ Workspace error\n"
            .class_basename($error).': '.mb_strimwidth(preg_replace('/\s+/', ' ', $error->getMessage()), 0, 300, '…')."\n"
            .$file."\n"
            .($request ? $request->method().' '.$request->path().($request->user() ? ' · user '.$request->user()->id : '') : 'console').' · '.now('Asia/Baghdad')->format('H:i');

        // Send after the response so a slow Telegram never slows a page.
        app()->terminating(function () use ($chat, $text) {
            try {
                $token = TelegramConfig::query()->find(1)?->bot_token;
                if (!$token) return;
                Http::connectTimeout(3)->timeout(5)->asForm()
                    ->post('https://api.telegram.org/bot'.$token.'/sendMessage', ['chat_id' => $chat, 'text' => $text, 'disable_web_page_preview' => 'true']);
            } catch (Throwable) { /* never report the reporter */ }
        });
    }
}
