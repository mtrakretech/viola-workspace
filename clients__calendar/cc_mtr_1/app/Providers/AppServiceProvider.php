<?php

namespace App\Providers;

use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind('db.connector.mysql', \App\Support\RetryingMySqlConnector::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        \Illuminate\Support\Facades\DB::connection()->beforeExecuting(fn ($sql, $bindings, $connection) => \App\Support\ActivityRecorder::beforeQuery($sql, $bindings, $connection));
        \Illuminate\Support\Facades\DB::listen(fn ($query) => \App\Support\ActivityRecorder::inserted($query));
        \Illuminate\Support\Facades\DB::listen(fn ($query) => \App\Support\LiveSignal::query($query->sql));
        \Illuminate\Support\Facades\Event::listen('eloquent.*', [\App\Support\ActivityRecorder::class, 'event']);
        \Illuminate\Support\Facades\RateLimiter::for('brief-drafts', fn (\Illuminate\Http\Request $request) => \Illuminate\Cache\RateLimiting\Limit::perMinute(60)->by($request->ip()));
        \Illuminate\Support\Facades\RateLimiter::for('brief-uploads', fn (\Illuminate\Http\Request $request) => \Illuminate\Cache\RateLimiting\Limit::perMinute(20)->by($request->ip()));
        if (!config('workspace.telegram_network_enabled')) {
            \Illuminate\Support\Facades\Http::globalRequestMiddleware(function ($request) {
                // Only the owner's error alert (ErrorAlert) may pass while team Telegram is off.
                if (strtolower($request->getUri()->getHost()) === 'api.telegram.org' && $request->getHeaderLine('X-Viola-Owner-Alert') !== '1') {
                    throw new \RuntimeException('Telegram delivery is disabled in this environment.');
                }
                return $request;
            });
        }
    }
}
