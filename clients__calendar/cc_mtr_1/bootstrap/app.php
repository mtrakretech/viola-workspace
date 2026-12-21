<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        using: function () {
            \Illuminate\Support\Facades\Route::middleware('web')->prefix(config('workspace.prefix'))->group(function () {
                require __DIR__.'/../routes/workspace.php';
                require __DIR__.'/../routes/social-brief.php';
                require __DIR__.'/../routes/web.php';
            });
        },
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->redirectUsersTo(fn (\Illuminate\Http\Request $request) => $request->user()?->isProductionOnly()
            ? route('production-team.index') : route('dashboard'));
        $middleware->web(append: [
            \App\Http\Middleware\EnsureWorkspacePageEntry::class,
            \App\Http\Middleware\EnsureActiveWorkspaceUser::class,
            \App\Http\Middleware\HandleInertiaRequests::class,
            \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
            \App\Http\Middleware\LogActivity::class,
        ]);

        $middleware->prependToPriorityList(
            \Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests::class,
            \App\Http\Middleware\EnsureWorkspacePageEntry::class,
        );

        $middleware->alias([
            'permission' => \App\Http\Middleware\CheckPermission::class,
            'staff' => \App\Http\Middleware\EnsureStaffUser::class,
            'standard-area' => \App\Http\Middleware\EnsureStandardArea::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontFlash(['bot_token']);
        $exceptions->report(fn (\Throwable $e) => \App\Support\ErrorAlert::report($e));
    })->create();
