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
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if (!config('workspace.telegram_network_enabled')) {
            \Illuminate\Support\Facades\Http::globalRequestMiddleware(function ($request) {
                if (strtolower($request->getUri()->getHost()) === 'api.telegram.org') {
                    throw new \RuntimeException('Telegram delivery is disabled in this environment.');
                }
                return $request;
            });
        }
    }
}
