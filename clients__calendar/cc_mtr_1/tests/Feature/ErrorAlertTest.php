<?php

namespace Tests\Feature;

use App\Support\ErrorAlert;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ErrorAlertTest extends TestCase
{
    use RefreshDatabase;

    public function test_server_error_goes_only_to_the_owner_chat_once(): void
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true])]);
        \App\Models\TelegramConfig::query()->updateOrCreate(['id' => 1], ['bot_token' => '123:abc', 'enabled' => false]);
        config(['services.error_alerts.chat_id' => '111']);
        $this->app['env'] = 'production';

        $error = new \RuntimeException('boom');
        ErrorAlert::report($error);
        ErrorAlert::report($error); // same error again within the hour: not sent
        ErrorAlert::report(new \Symfony\Component\HttpKernel\Exception\NotFoundHttpException()); // 404s are not alerts
        $this->app->terminate();

        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => $request['chat_id'] === '111' && str_contains($request['text'], 'boom'));
    }

    public function test_nothing_is_sent_without_a_chat_id(): void
    {
        Http::fake();
        config(['services.error_alerts.chat_id' => null]);
        $this->app['env'] = 'production';
        ErrorAlert::report(new \RuntimeException('boom'));
        $this->app->terminate();
        Http::assertNothingSent();
    }
}
