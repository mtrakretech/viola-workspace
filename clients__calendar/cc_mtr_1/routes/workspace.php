<?php

Route::post("/workspace/signup", [\App\Http\Controllers\WorkspaceSignupController::class, "start"])->middleware("throttle:20,10");
Route::post("/workspace/signup/verify", [\App\Http\Controllers\WorkspaceSignupController::class, "verify"])->middleware("throttle:30,10");

use App\Http\Requests\Auth\LoginRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

Route::get('/workspace/session', function (Request $request) {
    $user = $request->user();
    if (!$user && $request->session()->has('workspace_pending_user')) {
        $pending = \App\Models\User::find($request->session()->get('workspace_pending_user'));
        if ($pending && $pending->is_active && $pending->email_verified_at) {
            Auth::login($pending);
            $request->session()->forget('workspace_pending_user');
            $request->session()->regenerate();
            $user = $pending;
        } elseif ($pending && $pending->signup_pending) {
            $administrator = \App\Models\User::where('is_active', true)->whereHas('roles', fn ($query) => $query->where('slug', 'super-admin'))->orderBy('id')->first();
            return response()->json([
                'user' => null,
                'pending' => true,
                'pendingUser' => ['name' => $pending->name, 'avatar_url' => $pending->avatar_url],
                'administrator' => $administrator ? ['name' => $administrator->name, 'avatar_url' => $administrator->avatar_url] : null,
            ])->header('Cache-Control', 'no-store');
        }
    }
    if (!$user?->is_active) {
        return response()->json(['user' => null]);
    }
    return response()->json(['user' => [
        'id' => $user->id, 'email' => $user->email, 'name' => $user->name, 'avatar_url' => $user->avatar_url, 'username' => $user->username, 'phone' => $user->phone, 'jobTitle' => $user->job_title,
        'roles' => $user->roles->pluck('slug')->values(), 'permissions' => $user->getAllPermissions(), 'accountType' => $user->accountType(),
    ]]);
})->middleware('throttle:120,1');

Route::post('/workspace/login', function (LoginRequest $request) {
    $request->authenticate();
    if (!$request->user()->is_active) {
        $pending = $request->user();
        Auth::logout();
        if ($pending->signup_pending && $pending->email_verified_at) {
            $request->session()->regenerate();
            $request->session()->put('workspace_pending_user', $pending->id);
            return response()->json(['ok' => true, 'pending' => true]);
        }
        return response()->json(['message' => 'This account is inactive.'], 403);
    }
    $request->session()->regenerate();
    return response()->json(['ok' => true]);
})->middleware('throttle:60,1');

Route::post('/workspace/logout', function (Request $request) {
    $data = $request->validate(['pushEndpoint' => ['nullable', 'string', 'max:2048']]);
    if ($request->user() && !empty($data['pushEndpoint'])) {
        \Illuminate\Support\Facades\DB::table('workspace_push_subscriptions')
            ->where('user_id', $request->user()->id)->where('endpoint_hash', hash('sha256', $data['pushEndpoint']))->delete();
    }
    Auth::guard('web')->logout();
    $request->session()->invalidate();
    $request->session()->regenerateToken();
    return response()->json(['ok' => true]);
});

Route::get('/workspace/csrf', fn () => response()->json(['token' => csrf_token()]));

Route::post('/workspace/pending-avatar', function (Request $request) {
    $pending = \App\Models\User::find($request->session()->get('workspace_pending_user'));
    abort_unless($pending && $pending->signup_pending && $pending->email_verified_at, 403);
    $validated = $request->validate(['avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:51200']]);
    $oldAvatar = $pending->avatar;
    $pending->avatar = $validated['avatar']->storePublicly('avatars', 'public');
    $pending->save();
    if ($oldAvatar && str_starts_with($oldAvatar, 'avatars/')) \Illuminate\Support\Facades\Storage::disk('public')->delete($oldAvatar);
    return response()->json(['ok' => true, 'avatar_url' => $pending->avatar_url])->header('Cache-Control', 'no-store');
})->middleware('throttle:20,10');

Route::middleware('auth')->group(function () {
    Route::get('/workspace/ai-directory', function (Request $request) {
        abort_unless($request->user()->isSuperAdmin(), 403);
        return response()->json([
            'roles' => \App\Models\Role::orderBy('name')->get(['slug', 'name']),
            'users' => \App\Models\User::where('is_active', true)->get(['id', 'email', 'name', 'avatar'])->map(fn ($user) => ['email' => $user->email, 'name' => $user->name, 'avatar_url' => $user->avatar_url]),
        ])->header('Cache-Control', 'no-store');
    });
    Route::get('/workspace/notifications/inbox', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'index'])->middleware('throttle:120,1,workspace-inbox:');
    Route::post('/workspace/notifications/read', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'markRead']);
    Route::post('/workspace/notifications/read-all', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'markAllRead']);
    Route::get('/workspace/notifications/campaigns', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'campaigns']);
    Route::post('/workspace/notifications/send', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'send'])->middleware('throttle:10,1,workspace-send:');
    Route::get('/workspace/notifications/push', [\App\Http\Controllers\WorkspacePushController::class, 'config']);
    Route::post('/workspace/notifications/push/status', [\App\Http\Controllers\WorkspacePushController::class, 'status'])->middleware('throttle:60,1,workspace-push-status:');
    Route::post('/workspace/notifications/push/subscribe', [\App\Http\Controllers\WorkspacePushController::class, 'subscribe'])->middleware('throttle:20,1,workspace-push-subscribe:');
    Route::post('/workspace/notifications/push/unsubscribe', [\App\Http\Controllers\WorkspacePushController::class, 'unsubscribe']);
    Route::post('/workspace/notifications/push/test', [\App\Http\Controllers\WorkspacePushController::class, 'test'])->middleware('throttle:3,1,workspace-push-test:');

    Route::get('/workspace/clients', function (Request $request) {
        $user = $request->user();
        abort_unless($user->is_active && ($user->isSuperAdmin() || in_array('view-clients', $user->getAllPermissions())), 403);
        $query = \App\Models\Client::query()->orderBy('name');
        if (!$user->isSuperAdmin()) $query->whereHas('tasks', fn ($q) => $q->where('user_id', $user->id));
        return response()->json(['clients' => $query->get()->map(fn ($client) => [
            'id' => (string) $client->id, 'name' => $client->name,
            'logo' => $client->main_logo_url, 'description' => $client->description,
        ])])->header('Cache-Control', 'no-store');
    });

    Route::get('/workspace/attendance/today', [\App\Http\Controllers\WorkspaceAttendanceController::class, 'today'])->middleware('throttle:30,1');
    Route::get('/workspace/attendance/employees', [\App\Http\Controllers\WorkspaceAttendanceController::class, 'employees'])->middleware('throttle:30,1');
    Route::get('/workspace/passwords', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $items = \Illuminate\Support\Facades\DB::table('workspace_passwords')->where('user_id', $request->user()->id)->orderByDesc('id')->get();
        return response()->json(['items' => $items->map(fn ($item) => ['id' => $item->id] + json_decode(\Illuminate\Support\Facades\Crypt::decryptString($item->encrypted_data), true, 512, JSON_THROW_ON_ERROR))])->header('Cache-Control', 'no-store');
    });

    Route::post('/workspace/passwords', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $data = $request->validate([
            'id' => ['nullable', 'integer'], 'delete' => ['sometimes', 'boolean'],
            'name' => ['required_unless:delete,true', 'nullable', 'string', 'max:200'],
            'url' => ['nullable', 'url:http,https', 'max:2048'],
            'email' => ['nullable', 'string', 'max:320'], 'password' => ['nullable', 'string', 'max:4096'],
            'codes' => ['nullable', 'string', 'max:10000'], 'twoFactor' => ['nullable', 'string', 'max:10000'],
        ]);
        $query = \Illuminate\Support\Facades\DB::table('workspace_passwords')->where('user_id', $request->user()->id);
        if (!empty($data['id'])) {
            $query->where('id', $data['id']);
            abort_unless((clone $query)->exists(), 404);
        } elseif (!empty($data['delete'])) {
            abort(422);
        }
        if (!empty($data['delete'])) {
            $query->delete();
        } else {
            $encrypted = \Illuminate\Support\Facades\Crypt::encryptString(json_encode(\Illuminate\Support\Arr::only($data, ['name', 'url', 'email', 'password', 'codes', 'twoFactor']), JSON_THROW_ON_ERROR));
            if (!empty($data['id'])) {
                $query->update(['encrypted_data' => $encrypted, 'updated_at' => now()]);
            } else {
                \Illuminate\Support\Facades\DB::table('workspace_passwords')->insert(['user_id' => $request->user()->id, 'encrypted_data' => $encrypted, 'created_at' => now(), 'updated_at' => now()]);
            }
        }
        return response()->json(['ok' => true])->header('Cache-Control', 'no-store');
    })->middleware('throttle:60,1');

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

Route::get('/workspace/branding', [\App\Http\Controllers\WorkspaceBrandingController::class, 'show']);
Route::post('/workspace/branding', [\App\Http\Controllers\WorkspaceBrandingController::class, 'update'])->middleware('auth');
Route::get('/workspace/search', \App\Http\Controllers\WorkspaceSearchController::class)->middleware(['auth', 'throttle:60,1']);

Route::post('/workspace/branding/logo', [\App\Http\Controllers\WorkspaceBrandingController::class, 'logo'])->middleware('auth');

Route::post('/workspace/profile', [\App\Http\Controllers\ProfileController::class, 'update'])->middleware('auth');
Route::get('/workspace/appearance', [\App\Http\Controllers\SectionAppearanceController::class, 'index']);
Route::post('/workspace/appearance', [\App\Http\Controllers\SectionAppearanceController::class, 'update'])->middleware('auth');

Route::post('/workspace/recovery', [\App\Http\Controllers\WorkspaceRecoveryController::class, 'start'])->middleware('throttle:3,10');
Route::post('/workspace/recovery/reset', [\App\Http\Controllers\WorkspaceRecoveryController::class, 'reset'])->middleware('throttle:10,10');
Route::middleware('auth')->group(function () {
 Route::get('/workspace/mail-settings', [\App\Http\Controllers\WorkspaceMailAdminController::class, 'show']);
 Route::post('/workspace/mail-settings', [\App\Http\Controllers\WorkspaceMailAdminController::class, 'save'])->middleware('throttle:60,1');
 Route::post('/workspace/mail-settings/test', [\App\Http\Controllers\WorkspaceMailAdminController::class, 'test'])->middleware('throttle:60,1');
});

Route::get('/workspace/approval-requests', function (Request $request) {
 abort_unless($request->user()?->is_active && $request->user()->isSuperAdmin(),403);
 return response()->json(['users'=>\App\Models\User::where('signup_pending',true)->where('is_active',false)->get(['id','name','email','avatar','created_at'])])->header('Cache-Control','no-store');
})->middleware(['auth','throttle:60,1']);
