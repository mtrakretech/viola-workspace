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
    Route::get('/workspace/fonts', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        return response()->json(['files' => collect($disk->files('workspace-fonts'))->filter(fn ($p) => str_ends_with($p, '.json'))->map(function ($p) use ($disk) {
            $item = json_decode($disk->get($p), true);
            return is_array($item) ? $item : null;
        })->filter()->values()]);
    });
    Route::post('/workspace/fonts', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $data = $request->validate(['original' => ['required', 'file', 'max:20480'], 'edited' => ['required', 'file', 'max:20480'], 'name' => ['required', 'string', 'max:200']]);
        $id = (string) \Illuminate\Support\Str::uuid();
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        $original = $disk->putFileAs('workspace-fonts', $data['original'], $id.'.original');
        $edited = $disk->putFileAs('workspace-fonts', $data['edited'], $id.'.edited');
        if (!$original || !$edited || !$disk->put('workspace-fonts/'.$id.'.json', json_encode(['id' => $id, 'name' => $data['name']], JSON_THROW_ON_ERROR))) {
            $disk->delete(array_filter([$original, $edited]));
            abort(500, 'Font could not be saved.');
        }
        return response()->json(['id' => $id], 201);
    });
    Route::get('/workspace/fonts/{id}/{version}', function (Request $request, string $id, string $version) {
        abort_unless($request->user()->is_active, 403);
        abort_unless(in_array($version, ['original', 'edited'], true), 404);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        $path = 'workspace-fonts/'.$id.'.'.$version;
        abort_unless($disk->exists($path), 404);
        return $disk->download($path, 'font.bin', ['Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff']);
    })->whereUuid('id');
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
