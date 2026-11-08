<?php

use App\Http\Requests\Auth\LoginRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

Route::get('/workspace/session', function (Request $request) {
    $user = $request->user();
    if (!$user?->is_active) {
        return response()->json(['user' => null]);
    }
    return response()->json(['user' => [
        'id' => $user->id, 'email' => $user->email, 'name' => $user->name, 'avatar_url' => $user->avatar_url,
        'permissions' => $user->getAllPermissions(), 'accountType' => $user->accountType(),
    ]]);
})->middleware('throttle:120,1');

Route::post('/workspace/login', function (LoginRequest $request) {
    $request->authenticate();
    if (!$request->user()->is_active) {
        Auth::logout();
        return response()->json(['message' => 'This account is inactive.'], 403);
    }
    $request->session()->regenerate();
    return response()->json(['ok' => true]);
})->middleware('throttle:10,1');

Route::post('/workspace/logout', function (Request $request) {
    Auth::guard('web')->logout();
    $request->session()->invalidate();
    $request->session()->regenerateToken();
    return response()->json(['ok' => true]);
});

Route::get('/workspace/csrf', fn () => response()->json(['token' => csrf_token()]));

Route::middleware('auth')->group(function () {
    Route::get('/workspace/card-order', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        return response()->json(['order' => $request->user()->workspace_card_order ?? []]);
    });

    Route::post('/workspace/card-order', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $validated = $request->validate([
            'order' => ['required', 'array', 'max:100'],
            'order.*' => ['required', 'string', 'max:100', 'distinct'],
        ]);
        $request->user()->forceFill(['workspace_card_order' => $validated['order']])->save();
        return response()->json(['order' => $validated['order']]);
    });
});
