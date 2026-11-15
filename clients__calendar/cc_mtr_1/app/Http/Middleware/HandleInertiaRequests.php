<?php

namespace App\Http\Middleware;

use App\Models\Setting;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();

        if ($user) {
            $user->loadMissing('client:id,name,main_logo_path,prepare_logo_path,post_logo_path,production_logo_path,cgi_logo_path,print_primary_color,print_accent_color,print_reel_color');
        }

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user,
                'permissions' => fn () => $user ? $user->getAllPermissions() : [],
                'isSuperAdmin' => fn () => $user ? $user->isSuperAdmin() : false,
                'isClient' => fn () => $user ? $user->isClient() : false,
                'isProductionOnly' => fn () => $user ? $user->isProductionOnly() : false,
                'postOnly' => fn () => $user ? $user->hasPostOnlyAccess() : false,
                'accountType' => fn () => $user ? $user->accountType() : null,
                'client' => fn () => $user?->client ? [
                    'id' => $user->client->id,
                    'name' => $user->client->name,
                    'main_logo_url' => $user->client->main_logo_url,
                    'prepare_logo_url' => $user->client->prepare_logo_url,
                    'post_logo_url' => $user->client->post_logo_url,
                    'production_logo_url' => $user->client->production_logo_url,
                    'cgi_logo_url' => $user->client->cgi_logo_url,
                    'print_primary_color' => $user->client->print_primary_color,
                    'print_accent_color' => $user->client->print_accent_color,
                    'print_reel_color' => $user->client->print_reel_color,
                ] : null,
            ],
            'appSettings' => fn () => Setting::getAllSettings(),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
