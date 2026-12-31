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
            Auth::login($pending, true);
            $request->session()->forget('workspace_pending_user');
            $request->session()->regenerate();
            $user = $pending;
        } elseif ($pending && $pending->email_verified_at) {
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
        return response()->json(['user' => null])->header('Cache-Control', 'no-store');
    }
    $administrator = \App\Models\User::where('is_active', true)->whereHas('roles', fn ($query) => $query->where('slug', 'super-admin'))->orderBy('id')->first();
    return response()->json([
        'pendingUser' => ['name' => $user->name, 'avatar_url' => $user->avatar_url],
        'administrator' => $administrator ? ['name' => $administrator->name, 'avatar_url' => $administrator->avatar_url] : null,
        'user' => [
        'id' => $user->id, 'email' => $user->email, 'name' => $user->name, 'avatar_url' => $user->avatar_url, 'username' => $user->username, 'phone' => $user->phone, 'jobTitle' => $user->job_title,
        'attendanceEmployeeId' => $user->attendance_employee_id,
        'businessIds' => $user->workspaceClients()->pluck('id')->values(),
        'roles' => $user->roles->pluck('slug')->values(), 'permissions' => $user->getAllPermissions(), 'accountType' => $user->accountType(),
    ]])->header('Cache-Control', 'no-store');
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
    \App\Http\Controllers\LiveActivityController::forget($request);
    Auth::guard('web')->logout();
    $request->session()->invalidate();
    $request->session()->regenerateToken();
    return response()->json(['ok' => true]);
});

// Public reads the shell makes on every load (the token before every write too). They never use the
// account, so skip the middleware that looks it up and with it a database connection each time.
$withoutAccount = [\App\Http\Middleware\EnsureActiveWorkspaceUser::class, \App\Http\Middleware\HandleInertiaRequests::class, \App\Http\Middleware\LogActivity::class];
// One startup answer instead of four: session, csrf token, branding and appearance.
// Each part runs the same route code as its own address, so the answers are identical.
Route::get('/workspace/boot', function (Request $request) {
    $parts = [];
    foreach (['session', 'csrf', 'branding', 'appearance'] as $name) {
        try {
            $route = app('router')->getRoutes()->match(Request::create($request->getBaseUrl().'/'.ltrim(preg_replace('#/boot$#', '/'.$name, $request->getPathInfo()), '/'), 'GET'));
            $response = \Illuminate\Routing\Router::toResponse($request, $route->bind($request)->run());
            $parts[$name] = ['status' => $response->getStatusCode(), 'body' => json_decode($response->getContent())];
        } catch (\Throwable $error) {
            report($error);
            $parts[$name] = null; // the browser then asks for this part on its own
        }
    }
    return response()->json($parts)->header('Cache-Control', 'no-store, private');
})->withoutMiddleware($withoutAccount)->middleware('throttle:60,1');

Route::get('/workspace/csrf', fn () => response()->json(['token' => csrf_token()])->header('Cache-Control', 'no-store, private'))->withoutMiddleware($withoutAccount);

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

// Small avatars. File names are random per upload, so the answer never changes: cache it for a month.
Route::get('/workspace/avatars/{file}', function (string $file) {
    abort_unless(preg_match('/^[A-Za-z0-9._-]+\.(?:jpe?g|png|webp)$/i', $file), 404);
    $full = \Illuminate\Support\Facades\Storage::disk('public')->path('avatars/'.$file);
    abort_unless(is_file($full), 404);
    $small = \App\Support\AssetPreview::path($full, 320);
    return response()->file($small ?? $full, ['Cache-Control' => 'public, max-age=2592000, immutable']);
})->middleware('throttle:600,1,workspace-media:');

Route::post('/workspace/reminders/{reminder}/done', function (Request $request, int $reminder) {
    app(\App\Http\Controllers\CalendarReminderController::class)->complete($request, $reminder);
    return response()->json(['ok' => true]);
})->whereNumber('reminder')->middleware(['auth', 'throttle:60,1,reminder-done:']);
Route::get('/workspace/bio-summary/ticket', fn (Request $request) => response()->noContent(\App\Support\BioSummaries::redeem((string) $request->header('X-Bio-Ticket')) ? 204 : 404))
    ->withoutMiddleware($withoutAccount)->middleware('throttle:60,1,bio-summary-ticket:');
Route::get('/workspace/reminders', \App\Http\Controllers\ReminderHistoryController::class)->middleware(['auth', 'throttle:60,1,reminder-history:']);

// Reminders in the iPhone's Dynamic Island and on its Lock Screen.
Route::post('/workspace/live-activities/device', [\App\Http\Controllers\LiveActivityController::class, 'device'])->middleware(['auth', 'throttle:60,1,live-activity-device:']);
Route::post('/workspace/live-activities/android', [\App\Http\Controllers\LiveActivityController::class, 'android'])->middleware(['auth', 'throttle:60,1,android-reminders:']);
Route::post('/workspace/live-activities/ticket', [\App\Http\Controllers\LiveActivityController::class, 'ticket'])
    ->withoutMiddleware([...$withoutAccount, \Illuminate\Foundation\Http\Middleware\VerifyCsrfToken::class, \Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class])->middleware('throttle:60,1,live-activity-ticket:');

// The picture of a chat on its alert, while the app is closed.
Route::get('/workspace/chats/face/{id}/{version}/{until}/{proof}', [\App\Http\Controllers\WorkspaceChatController::class, 'face'])
    ->whereUuid('id')->where(['version' => '[0-9a-f]{12}', 'until' => '[0-9]{10}', 'proof' => '[0-9a-f]{64}'])->withoutMiddleware($withoutAccount)->middleware('throttle:600,1,chat-face:');

// Phones download new stories while nobody has the app open; a ticket from the push is the proof (StoryAhead.php).
Route::controller(\App\Http\Controllers\StoryController::class)->prefix('/workspace/stories/ahead')->withoutMiddleware($withoutAccount)->middleware('throttle:1200,1,story-ahead:')->group(function () {
    Route::get('/phone', 'aheadPhone');
    Route::get('/{id}/{part}', 'aheadFile')->whereNumber('id')->whereIn('part', ['media', 'poster', 'audio']);
});
Route::middleware('auth')->prefix('/workspace/stories')->group(function () {
    Route::controller(\App\Http\Controllers\StoryMusicController::class)->prefix('/music')->middleware('throttle:240,1,story-music:')->whereNumber('track')->group(function () {
        Route::get('/', 'index');
        Route::get('/own', 'own');
        Route::post('/own', 'add')->middleware('throttle:60,1,story-song-add:');
        Route::post('/{track}/remove', 'remove');
        Route::post('/{track}/favorite', 'favorite');
        Route::post('/{track}/prepare', 'prepare');
        Route::get('/{track}/play', 'play');
        Route::get('/{track}/cover', 'cover');
    });
    Route::controller(\App\Http\Controllers\StorySettingsController::class)->prefix('/settings')->middleware('throttle:120,1,story-settings:')->group(function () {
        Route::get('/', 'show');
        Route::post('/', 'general');
        Route::post('/rule', 'rule');
        Route::post('/order', 'order');
        Route::post('/preset', 'preset');
        Route::get('/check/{user}', 'check');
    });
    Route::controller(\App\Http\Controllers\StoryController::class)->group(function () {
        Route::get('/', 'index')->middleware('throttle:120,1,story-feed:');
        Route::get('/ahead', 'ahead')->middleware('throttle:60,1,story-ahead-list:');
        Route::get('/archive', 'archive')->middleware('throttle:120,1,story-archive:');
        Route::get('/options', 'options')->middleware('throttle:60,1,story-options:');
        Route::get('/places', \App\Http\Controllers\StoryPlaceController::class)->middleware('throttle:20,1,story-places:');
        Route::get('/people', 'people')->middleware('throttle:60,1,story-options:');
        Route::post('/upload', 'upload')->middleware('throttle:240,1,story-upload:');
        Route::post('/', 'store')->middleware('throttle:20,1,story-post:');
        Route::middleware('throttle:240,1,story-action:')->whereNumber('id')->group(function () {
            Route::post('/{id}', 'update');
            Route::post('/{id}/delete', 'destroy');
            Route::post('/{id}/view', 'view');
            Route::post('/{id}/film', 'makeFilm')->middleware('throttle:10,1,story-film:');
            Route::get('/{id}/film', 'film');
            Route::post('/{id}/react', 'react');
            Route::post('/{id}/reply', 'reply');
            Route::post('/{id}/answer', 'answer');
            Route::post('/{id}/share', 'share');
            Route::post('/{id}/repost', 'repost');
            Route::get('/{id}/seen', 'seen');
        });
        Route::get('/{id}/media', 'media')->whereNumber('id')->middleware('throttle:900,1,story-media:');
        Route::get('/{id}/audio', 'audio')->whereNumber('id')->middleware('throttle:900,1,story-media:');
        Route::get('/{id}/poster', 'poster')->whereNumber('id')->middleware('throttle:900,1,story-media:');
    });
});

Route::middleware('auth')->group(function () {
    Route::post('/workspace/password', [\App\Http\Controllers\Auth\PasswordController::class, 'update'])->middleware('throttle:10,1');
    Route::get('/workspace/profile/username-availability', function (Request $request) {
        $validated = $request->validate(['username' => ['required', 'string', 'min:4', 'max:40', 'regex:/^[a-zA-Z0-9_.-]+$/']]);
        $available = !\Illuminate\Support\Facades\DB::table('users')->whereRaw('LOWER(username) = ?', [strtolower($validated['username'])])->where('id', '!=', $request->user()->id)->exists();
        return response()->json(['available' => $available])->header('Cache-Control', 'no-store');
    })->middleware('throttle:30,1');

    Route::post('/workspace/contact', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $data = $request->validate(['name' => ['required', 'string', 'max:120'], 'email' => ['required', 'email', 'max:255'], 'message' => ['required', 'string', 'max:3000']]);
        \Illuminate\Support\Facades\DB::table('workspace_contact_requests')->insert(['user_id' => $request->user()->id, 'name' => trim($data['name']), 'email' => trim($data['email']), 'message' => trim($data['message']), 'created_at' => now(), 'updated_at' => now()]);
        return response()->json(['ok' => true], 201);
    })->middleware('throttle:5,10');
    Route::get('/workspace/feedback', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $items = \Illuminate\Support\Facades\DB::table('workspace_feedback as feedback')
            ->join('users', 'users.id', '=', 'feedback.user_id')
            ->leftJoin('clients', 'clients.id', '=', 'users.client_id')
            ->whereIn('feedback.id', function ($query) {
                $query->selectRaw('MAX(id)')->from('workspace_feedback')->groupBy('user_id');
            })
            ->where('feedback.share_publicly', true)
            ->where('users.is_active', true)
            ->latest('feedback.id')->limit(100)
            ->get(['feedback.rating', 'feedback.message', 'feedback.created_at', 'users.name as user_name', 'users.avatar as user_avatar', 'users.client_id', 'clients.name as client_name', 'clients.main_logo_path', 'clients.logo_path'])
            ->map(function ($item) {
                $isClient = $item->client_id !== null;
                $logoPath = $item->main_logo_path ?: $item->logo_path;
                $image = $isClient
                    ? ($logoPath ? \Illuminate\Support\Facades\Storage::disk('public')->url($logoPath) : null)
                    : ($item->user_avatar ? \Illuminate\Support\Facades\Storage::disk('public')->url($item->user_avatar) : null);
                return [
                    'rating' => (int) $item->rating,
                    'message' => $item->message,
                    'created_at' => \Illuminate\Support\Carbon::parse($item->created_at)->toIso8601String(),
                    'author_name' => $isClient ? ($item->client_name ?: $item->user_name) : $item->user_name,
                    'author_type' => $isClient ? 'client' : 'user',
                    'author_image' => $image,
                ];
            });
        return response()->json(['items' => $items, 'own_rating' => \Illuminate\Support\Facades\DB::table('workspace_feedback')->where('user_id', $request->user()->id)->latest('id')->first(['rating', 'message']), 'has_submitted' => \Illuminate\Support\Facades\DB::table('workspace_feedback')->where('user_id', $request->user()->id)->exists()])->header('Cache-Control', 'no-store');
    });
    Route::post('/workspace/feedback/delete', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        \Illuminate\Support\Facades\DB::transaction(function () use ($request) {
            \Illuminate\Support\Facades\DB::table('users')->where('id', $request->user()->id)->lockForUpdate()->first();
            \Illuminate\Support\Facades\DB::table('workspace_feedback')->where('user_id', $request->user()->id)->delete();
        });
        return response()->json(['ok' => true]);
    })->middleware('throttle:10,1');
    Route::post('/workspace/feedback', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $data = $request->validate(['rating' => ['required', 'integer', 'min:1', 'max:5'], 'message' => ['nullable', 'string', 'max:2000'], 'share_publicly' => ['required', 'boolean']]);
        abort_if(trim($data['message'] ?? '') === '', 422, 'Please add feedback before submitting.');
        \Illuminate\Support\Facades\DB::transaction(function () use ($request, $data) {
            // Lock the account so concurrent submissions cannot both pass the existence check.
            \Illuminate\Support\Facades\DB::table('users')->where('id', $request->user()->id)->lockForUpdate()->first();
            $existing = \Illuminate\Support\Facades\DB::table('workspace_feedback')->where('user_id', $request->user()->id)->latest('id')->first();
            if ($existing) {
                \Illuminate\Support\Facades\DB::table('workspace_feedback')->where('id', $existing->id)->update(['rating' => $data['rating'], 'message' => trim($data['message']), 'updated_at' => now()]);
                return;
            }
            \Illuminate\Support\Facades\DB::table('workspace_feedback')->insert(['user_id' => $request->user()->id, 'rating' => $data['rating'], 'message' => trim($data['message']), 'share_publicly' => $data['share_publicly'], 'created_at' => now(), 'updated_at' => now()]);
            if ($data['share_publicly']) \App\Services\WorkspaceSectionNotification::added($request->user(), 'بۆچوونەکان', '', '/?tool=feedback');
        });
        return response()->json(['ok' => true], 201);
    })->middleware('throttle:10,1');
    Route::match(['get', 'post'], '/workspace/inspiration', \App\Http\Controllers\WorkspaceInspirationController::class);
    Route::post('/workspace/inspiration/preview', \App\Http\Controllers\InspirationLinkPreviewController::class)->middleware('throttle:20,1');
    Route::post('/workspace/inspiration/images', [\App\Http\Controllers\WorkspaceInspirationController::class, 'upload']);
    Route::get('/workspace/inspiration/categories', [\App\Http\Controllers\WorkspaceInspirationController::class, 'categories']);
    Route::post('/workspace/inspiration/items', [\App\Http\Controllers\WorkspaceInspirationController::class, 'quickSave'])->middleware('throttle:60,1');
    Route::get('/workspace/inspiration/images/{name}', [\App\Http\Controllers\WorkspaceInspirationController::class, 'image']);
    Route::match(['get', 'post'], '/workspace/ai-instructions', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $targetId = $request->input('userId') ?: $request->user()->id;
        abort_unless(ctype_digit((string) $targetId), 422);
        abort_unless((string) $targetId === (string) $request->user()->id || $request->user()->isSuperAdmin(), 403);
        $target = \App\Models\User::where('is_active', true)->findOrFail($targetId);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        $path = 'workspace-ai-instructions/'.$target->id.'.json';
        if ($request->isMethod('post')) {
            $data = $request->validate(['behavior' => ['present', 'nullable', 'string', 'max:6000'], 'custom' => ['present', 'nullable', 'string', 'max:6000']]);
            abort_unless($disk->put($path, json_encode(['behavior' => $data['behavior'] ?? '', 'custom' => $data['custom'] ?? ''], JSON_THROW_ON_ERROR)), 500, 'Could not save instructions.');
            return response()->json(['success' => true])->header('Cache-Control', 'no-store');
        }
        $settings = $disk->exists($path) ? json_decode($disk->get($path), true) : [];
        $users = $request->user()->isSuperAdmin() ? \App\Models\User::where('is_active', true)->orderBy('name')->get(['id', 'name', 'email'])->map(fn ($item) => ['id' => (string) $item->id, 'displayName' => $item->name, 'email' => $item->email]) : [];
        return response()->json(['configured' => $disk->exists($path), 'instructions' => ['behavior' => is_string($settings['behavior'] ?? null) ? $settings['behavior'] : '', 'custom' => is_string($settings['custom'] ?? null) ? $settings['custom'] : ''], 'users' => $users])->header('Cache-Control', 'no-store');
    });
    Route::get('/workspace/ai-directory', function (Request $request) {
        abort_unless($request->user()->isSuperAdmin(), 403);
        return response()->json([
            'roles' => \App\Models\Role::orderBy('name')->get(['slug', 'name']),
            'users' => \App\Models\User::where('is_active', true)->get(['id', 'email', 'name', 'avatar'])->map(fn ($user) => ['email' => $user->email, 'name' => $user->name, 'avatar_url' => $user->avatar_url]),
        ])->header('Cache-Control', 'no-store');
    });
    Route::controller(\App\Http\Controllers\WorkspaceChatController::class)->prefix('/workspace/chats')->whereUuid(['id', 'message'])->whereNumber('person')->group(function () {
        Route::get('/', 'index')->middleware('throttle:240,1,chat-list:');
        Route::get('/storage', 'storage')->middleware('throttle:120,1,chat-storage:');
        Route::put('/storage/{person}', 'keep')->middleware('throttle:120,1,chat-storage:');
        Route::get('/upload/{upload}', 'uploaded')->whereUuid('upload')->middleware('throttle:240,1,chat-uploaded:');
        Route::post('/{id}/messages/{message}/ready', 'ready')->middleware('throttle:120,1,chat-ready:');
        Route::get('/doing', 'doing')->middleware('throttle:240,1,chat-doing:');
        Route::post('/{id}/doing', 'say')->middleware('throttle:120,1,chat-say:');
        Route::get('/{id}/messages', 'messages')->middleware('throttle:300,1,chat-read:');
        Route::get('/{id}/days', 'days')->middleware('throttle:120,1,chat-days:');
        Route::get('/{id}/messages/{message}/seen', 'seen')->middleware('throttle:240,1,chat-seen:');
        Route::get('/files/{id}', 'file')->middleware('throttle:900,1,chat-file:');
        Route::get('/files/{id}/preview', 'preview')->middleware('throttle:900,1,chat-file:');
        Route::get('/{id}/photo', 'photo')->middleware('throttle:900,1,chat-file:');
        Route::post('/upload', 'upload')->middleware('throttle:240,1,chat-upload:');
        Route::post('/search', 'search')->middleware('throttle:60,1,chat-search:');
        Route::post('/{id}/messages', 'send')->middleware('throttle:120,1,chat-send:');
        Route::middleware('throttle:240,1,chat-action:')->group(function () {
            Route::post('/', 'store');
            Route::post('/read', 'read');
            Route::post('/archive', 'archive');
            Route::post('/leave', 'leave');
            Route::put('/pins', 'pins');
            Route::patch('/{id}', 'update');
            Route::post('/{id}/people', 'add');
            Route::patch('/{id}/people/{person}', 'standing');
            Route::delete('/{id}/people/{person}', 'remove');
            Route::post('/{id}/messages/delete', 'delete');
            Route::patch('/{id}/messages/{message}', 'edit');
            Route::post('/{id}/messages/{message}/pin', 'pin');
            Route::post('/{id}/messages/{message}/react', 'react');
            Route::post('/{id}/messages/{message}/vote', 'vote');
        });
    });
    Route::prefix('/workspace/support')->middleware('throttle:90,1,workspace-support:')->group(function () {
        Route::get('/', [\App\Http\Controllers\WorkspaceSupportController::class, 'index']);
        Route::get('/directory', [\App\Http\Controllers\WorkspaceSupportController::class, 'directory']);
        Route::post('/', [\App\Http\Controllers\WorkspaceSupportController::class, 'create'])->middleware('throttle:10,1,workspace-support-write:');
        Route::get('/{id}', [\App\Http\Controllers\WorkspaceSupportController::class, 'show'])->whereUuid('id');
        Route::post('/{id}/approve', [\App\Http\Controllers\WorkspaceSupportController::class, 'approve'])->whereUuid('id');
        Route::post('/{id}/reply', [\App\Http\Controllers\WorkspaceSupportController::class, 'reply'])->whereUuid('id');
    });

    Route::get('/workspace/notifications/inbox', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'index'])->middleware('throttle:120,1,workspace-inbox:');
    Route::post('/workspace/notifications/read', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'markRead']);
    Route::post('/workspace/notifications/read-all', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'markAllRead']);
    Route::match(['get', 'post'], '/workspace/notifications/daily-settings', [\App\Http\Controllers\DailyStaffNotificationController::class, 'settings']);
    Route::match(['get', 'post'], '/workspace/notifications/reminder-settings', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'reminderSettings']);
    Route::get('/workspace/notifications/campaigns', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'campaigns']);
    Route::post('/workspace/notifications/send', [\App\Http\Controllers\WorkspaceAnnouncementController::class, 'send'])->middleware('throttle:10,1,workspace-send:');
    Route::get('/workspace/notifications/push', [\App\Http\Controllers\WorkspacePushController::class, 'config']);
    Route::post('/workspace/notifications/push/status', [\App\Http\Controllers\WorkspacePushController::class, 'status'])->middleware('throttle:60,1,workspace-push-status:');
    Route::post('/workspace/notifications/push/subscribe', [\App\Http\Controllers\WorkspacePushController::class, 'subscribe'])->middleware('throttle:20,1,workspace-push-subscribe:');
    Route::post('/workspace/notifications/push/unsubscribe', [\App\Http\Controllers\WorkspacePushController::class, 'unsubscribe']);
    Route::post('/workspace/notifications/push/test', [\App\Http\Controllers\WorkspacePushController::class, 'test'])->middleware('throttle:3,1,workspace-push-test:');

    Route::get('/workspace/clients', function (Request $request) {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        // Viola AI's Work shows the whole team every active client; everywhere else staff keep their own ones.
        $forAi = $request->query('for') === 'ai';
        $team = !$user->isClient() && $user->roles()->exists();
        if ($forAi && !$user->isSuperAdmin() && $user->hasRole('ai-no-client-info')) return response()->json(['clients' => []])->header('Cache-Control', 'no-store');
        // Bio Link: managers make pages for every active client, like super admins.
        $forBio = $request->query('for') === 'bio' && !$user->isClient() && ($user->isSuperAdmin() || $user->hasRole('manager'));
        $query = (($forAi && $team) || $forBio ? \App\Models\Client::query()->where('is_active', true) : $user->workspaceClients())->orderBy('name');
        // Bio Link shows how many people a monthly summary would reach.
        $accounts = $forBio || ($user->isSuperAdmin() && !$forAi) ? \App\Models\User::where('is_active', true)->whereNotNull('client_id')->whereHas('roles', fn ($q) => $q->where('slug', 'client'))->selectRaw('client_id, COUNT(*) AS people')->groupBy('client_id')->pluck('people', 'client_id') : null;
        return response()->json(['clients' => $query->get()->map(fn ($client) => [
            'id' => (string) $client->id, 'name' => $client->name,
            'logo' => $client->main_logo_url, 'description' => $client->description,
            // Bio Link makes page colours from these.
            'colors' => ['main' => $client->print_primary_color, 'accent' => $client->print_accent_color],
            ...($accounts ? ['accounts' => (int) ($accounts[$client->id] ?? 0)] : []),
        ])])->header('Cache-Control', 'no-store');
    });
    Route::get('/workspace/report-catalog', function (Request $request) {
        $user = $request->user();
        abort_unless($user->is_active && !$user->isClient() && ($user->isSuperAdmin() || $user->hasRole('viola-staff')), 403);

        $schedule = \App\Models\Task::query()
            ->join('clients', 'clients.id', '=', 'tasks.client_id')
            ->join('work_types', 'work_types.id', '=', 'tasks.work_type_id')
            ->where('clients.is_active', true)
            ->whereNotNull('tasks.scheduled_date')
            ->whereIn('work_types.slug', ['post', 'over-post', 'reel', 'over-reel'])
            ->selectRaw("tasks.client_id, DATE(tasks.scheduled_date) AS day,
                SUM(CASE WHEN work_types.slug IN ('post', 'over-post') THEN 1 ELSE 0 END) AS designs,
                SUM(CASE WHEN work_types.slug IN ('reel', 'over-reel') THEN 1 ELSE 0 END) AS reels")
            ->groupBy('tasks.client_id')->groupByRaw('DATE(tasks.scheduled_date)')
            ->toBase()->get()->groupBy('client_id');

        $clients = \App\Models\Client::query()->where('is_active', true)->with('monthlyTargets')->orderBy('name')->orderBy('id')
            ->get(['id', 'name', 'monthly_posts', 'monthly_reels', 'report_studio_id', 'report_auto_link_disabled'])
            ->map(fn ($client) => [
                'id' => (string) $client->id,
                'name' => $client->name,
                'reportId' => $client->report_studio_id,
                'autoLink' => !$client->report_auto_link_disabled,
                'package' => ['designs' => $client->monthly_posts, 'reels' => $client->monthly_reels],
                'schedule' => $schedule->get($client->id, collect())->mapWithKeys(fn ($day) => [
                    $day->day => ['designs' => (int) $day->designs, 'reels' => (int) $day->reels],
                ]),
                'packageMonths' => $client->monthlyTargets->mapWithKeys(fn ($target) => [substr($target->month, 0, 7) => ['designs' => $target->posts, 'reels' => $target->reels]]),
            ]);

        return response()->json(['clients' => $clients])->header('Cache-Control', 'private, no-store');
    });
    Route::get('/workspace/report-clients', function (Request $request) {
        $user = $request->user();
        abort_unless($user->is_active && ($user->isSuperAdmin() || $user->hasPermission('workspace-reports-view')), 403);
        if (!$request->boolean('include_match_candidates')) {
            $ids = $user->workspaceClients()->whereNotNull('report_studio_id')->pluck('report_studio_id');
            return response()->json(['ids' => $ids])->header('Cache-Control', 'private, no-store');
        }
        $allowed = $user->workspaceClients()->pluck('id')->flip();
        $catalog = \App\Models\Client::query()->get(['id', 'name', 'report_studio_id', 'report_auto_link_disabled']);
        $nameKey = static fn (string $name): string => mb_strtolower(trim(preg_replace('/\s+/u', ' ', $name)));
        $nameCounts = $catalog->countBy(fn ($client) => $nameKey($client->name));
        $scoped = $catalog->filter(fn ($client) => $allowed->has($client->id));
        return response()->json([
            'ids' => $scoped->pluck('report_studio_id')->filter()->values(),
            'names' => $scoped->filter(fn ($client) => !$client->report_studio_id && !$client->report_auto_link_disabled && $nameCounts[$nameKey($client->name)] === 1)
                ->map(fn ($client) => $nameKey($client->name))->values(),
            'reserved' => $catalog->pluck('report_studio_id')->filter()->map(fn ($id) => hash('sha256', (string) $id))->values(),
        ])->header('Cache-Control', 'private, no-store');
    });
    Route::put('/clients/{client}/report-link', function (Request $request, \App\Models\Client $client) {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $data = $request->validate(['report_studio_id' => ['present', 'nullable', 'string', 'max:255', \Illuminate\Validation\Rule::unique('clients')->ignore($client->id)]]);
        $client->forceFill($data + ['report_auto_link_disabled' => $data['report_studio_id'] === null])->save();
        return back()->with('success', 'Report link saved.');
    });

    Route::prefix('/workspace/attendance/requests')->middleware('throttle:30,1,attendance-requests:')->controller(\App\Http\Controllers\WorkspaceAttendanceRequestController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/', 'store');
        Route::get('/chat', 'chat');
        Route::post('/chat', 'postChat');
        Route::get('/{id}/messages', 'messages')->whereUuid('id');
        Route::post('/{id}/messages', 'reply')->whereUuid('id');
        Route::get('/{id}/proof', 'proof')->whereUuid('id');
        Route::post('/{id}/decision', 'decide')->whereUuid('id');
    });
    Route::get('/workspace/attendance/today', [\App\Http\Controllers\WorkspaceAttendanceController::class, 'today'])->middleware('throttle:30,1,attendance-today:');
    Route::prefix('/workspace/attendance/manage')->middleware('throttle:45,1,attendance-manage:')->controller(\App\Http\Controllers\WorkspaceAttendanceManageController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/{operation}', 'store')->whereIn('operation', ['correction', 'status', 'import', 'sync']);
    });
    Route::get('/workspace/attendance/team-today', [\App\Http\Controllers\WorkspaceAttendanceController::class, 'teamToday'])->middleware('throttle:30,1,attendance-team:');
    Route::get('/workspace/attendance/employees', [\App\Http\Controllers\WorkspaceAttendanceController::class, 'employees'])->middleware('throttle:30,1,attendance-employees:');
    Route::post('/workspace/activity/heartbeat', [\App\Http\Controllers\WorkspaceActivityTrackerController::class, 'heartbeat'])->middleware('throttle:120,1,activity-heartbeat:');
    Route::get('/workspace/activity/tracker', [\App\Http\Controllers\WorkspaceActivityTrackerController::class, 'snapshot'])->middleware('throttle:30,1,activity-tracker:');
    Route::get('/workspace/notifications/delivery-health', function(Request $request) {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(),403);
        $devices=[];
        foreach(\Illuminate\Support\Facades\DB::table('workspace_push_subscriptions')->get(['subscription']) as $device) {
            try {$platform=\App\Services\WorkspaceWebPush::platform($device);}catch(\Throwable){$platform='invalid';}
            $devices[$platform]=($devices[$platform] ?? 0)+1;
        }
        $db=\Illuminate\Support\Facades\DB::class;
        return response()->json(['devices'=>$devices,'queued'=>$db::table('jobs')->where('queue','like','workspace-push%')->count(),'failed'=>$db::table('failed_jobs')->where('queue','like','workspace-push%')->count(),'recent'=>$db::table('workspace_push_deliveries')->where('created_at','>=',now()->subDay())->selectRaw('platform,status,COUNT(*) AS total,MAX(duration_ms) AS max_ms')->groupBy('platform','status')->get()])->header('Cache-Control','no-store');
    });
    Route::match(['get','post'], '/workspace/section-updates', \App\Http\Controllers\WorkspaceSectionUpdatesController::class);
    Route::get('/workspace/passwords', function (Request $request) {
        abort_unless($request->user()->is_active && $request->user()->canUsePasswordManager(), 403);
        $items = \Illuminate\Support\Facades\DB::table('workspace_passwords')->leftJoin('users', 'users.id', '=', 'workspace_passwords.user_id')->where('workspace_passwords.is_team_shared', true)->orderByDesc('workspace_passwords.id')->get(['workspace_passwords.*', 'users.name as creator_name', 'users.avatar as creator_avatar']);
        return response()->json(['items' => $items->map(fn ($item) => ['id' => $item->id, 'createdBy' => $item->creator_name ?? 'Administrator', 'createdByAvatar' => $item->creator_avatar ? \Illuminate\Support\Facades\Storage::disk('public')->url($item->creator_avatar) : null] + json_decode(\Illuminate\Support\Facades\Crypt::decryptString($item->encrypted_data), true, 512, JSON_THROW_ON_ERROR))])->header('Cache-Control', 'no-store');
    });

    Route::post('/workspace/passwords', function (Request $request) {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
        $data = $request->validate([
            'id' => ['nullable', 'integer'], 'delete' => ['sometimes', 'boolean'],
            'name' => ['required_unless:delete,true', 'nullable', 'string', 'max:200'],
            'url' => ['nullable', 'url:http,https', 'max:2048'],
            'email' => ['nullable', 'string', 'max:320'], 'password' => ['nullable', 'string', 'max:4096'],
            'codes' => ['nullable', 'string', 'max:10000'], 'twoFactor' => ['nullable', 'string', 'max:10000'],
        ]);
        $query = \Illuminate\Support\Facades\DB::table('workspace_passwords')->where('is_team_shared', true);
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
                \Illuminate\Support\Facades\DB::table('workspace_passwords')->insert(['user_id' => $request->user()->id, 'is_team_shared' => true, 'encrypted_data' => $encrypted, 'created_at' => now(), 'updated_at' => now()]);
                \App\Services\WorkspaceSectionNotification::added($request->user(), 'بەڕێوەبەری وشەی نهێنی', '', '/?tool=password-manager');
            }
        }
        return response()->json(['ok' => true])->header('Cache-Control', 'no-store');
    })->middleware('throttle:60,1');

    Route::get('/workspace/fonts', function (Request $request) {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        return response()->json(['files' => collect($disk->files('workspace-fonts'))->filter(fn ($p) => str_ends_with($p, '.json'))->map(function ($p) use ($disk) {
            $item = json_decode($disk->get($p), true);
            return is_array($item) ? $item : null;
        })->filter()->values()]);
    });
    Route::post('/workspace/fonts', function (Request $request) {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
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
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
        abort_unless(in_array($version, ['original', 'edited'], true), 404);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        $path = 'workspace-fonts/'.$id.'.'.$version;
        abort_unless($disk->exists($path), 404);
        return $disk->download($path, 'font.bin', ['Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff']);
    })->whereUuid('id');
    Route::get('/workspace/notes', function (Request $request) {
        abort_unless($request->user()->is_active && ($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-notes')), 403);
        $path = 'workspace-notes/'.$request->user()->id.'.json';
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        return response()->json(['notes' => $disk->exists($path) ? (json_decode($disk->get($path), true) ?: []) : []]);
    });
    Route::post('/workspace/note-attachments', function (Request $request) {
        abort_unless($request->user()->is_active && ($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-notes')), 403);
        $data = $request->validate(['file' => ['required', 'file', 'max:10240']]);
        $id = (string) \Illuminate\Support\Str::uuid();
        $dir = 'workspace-note-attachments/'.$request->user()->id;
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        abort_unless($disk->putFileAs($dir, $data['file'], $id), 500, 'Could not save attachment.');
        return response()->json(['id' => $id, 'name' => mb_substr(basename(str_replace('\\', '/', $data['file']->getClientOriginalName())), 0, 200)], 201);
    });
    Route::get('/workspace/note-attachments/{id}', function (Request $request, string $id) {
        abort_unless($request->user()->is_active && ($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-notes')), 403);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        $path = 'workspace-note-attachments/'.$request->user()->id.'/'.$id;
        abort_unless($disk->exists($path), 404);
        return $disk->download($path, 'attachment', ['Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    })->whereUuid('id');
    Route::post('/workspace/notes', function (Request $request) {
        abort_unless($request->user()->is_active && ($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-notes')), 403);
        $data = $request->validate(['notes' => ['present', 'array', 'max:1000'], 'notes.*.id' => ['required', 'uuid'], 'notes.*.title' => ['present', 'nullable', 'string', 'max:500'], 'notes.*.body' => ['present', 'nullable', 'string', 'max:100000'], 'notes.*.sketch' => ['sometimes', 'string', 'max:1500000', 'regex:/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/D'], 'notes.*.attachments' => ['sometimes', 'array', 'max:50'], 'notes.*.attachments.*.id' => ['required', 'uuid'], 'notes.*.attachments.*.name' => ['required', 'string', 'max:200'], 'notes.*.updatedAt' => ['required', 'string', 'max:40']]);
        abort_unless(\Illuminate\Support\Facades\Storage::disk('local')->put('workspace-notes/'.$request->user()->id.'.json', json_encode(array_map(fn ($note) => array_merge($note, ['title' => $note['title'] ?? '', 'body' => $note['body'] ?? '']), $data['notes']))), 500, 'Could not write notes.');
        return response()->json(['ok' => true]);
    });
    Route::post('/workspace/over-tasks', function (Request $request) {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        if ($user->isClient()) abort_unless($request->filled('client_id') && !$request->filled('external_name'), 403);
        $data = $request->validate([
            'client_id' => ['nullable', 'required_without:external_name', 'integer'],
            'external_name' => ['nullable', 'required_without:client_id', 'string', 'max:255'],
            'kind' => ['required', \Illuminate\Validation\Rule::in(['post', 'reel'])],
            'date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'images' => ['nullable', 'array', 'max:10'],
            'images.*' => ['required', 'image', 'mimes:jpeg,png,webp', 'max:10240'],
        ]);
        if (! empty($data['client_id']) && ! empty($data['external_name'])) throw \Illuminate\Validation\ValidationException::withMessages(['external_name' => 'Choose a client or enter a name, not both.']);
        if (! empty($data['client_id'])) abort_unless($user->workspaceClients()->whereKey($data['client_id'])->exists(), 403, 'This client is not assigned to you.');
        $type = \App\Models\WorkType::where('slug', 'over-'.$data['kind'])->where('is_active', true)->firstOrFail();
        $stored = [];
        try {
            \Illuminate\Support\Facades\DB::transaction(function () use ($user, $data, $type, &$stored) {
                $task = \App\Models\Task::create([
                    'user_id' => $user->id, 'client_id' => $data['client_id'] ?? null, 'external_name' => $data['external_name'] ?? null, 'work_type_id' => $type->id,
                    'scheduled_date' => $data['date'], 'notes' => $data['notes'] ?? null, 'created_by' => $user->id, 'status' => 'pending',
                ]);
                foreach ($data['images'] ?? [] as $image) {
                    $path = $image->store('task-references', 'local');
                    if (! $path) throw new \RuntimeException('Unable to store image.');
                    $stored[] = $path;
                    $task->references()->create(['kind' => 'file', 'name' => mb_substr($image->getClientOriginalName(), 0, 255), 'value' => $path]);
                }
            });
        } catch (\Throwable $error) {
            \Illuminate\Support\Facades\Storage::disk('local')->delete($stored);
            throw $error;
        }
        return response()->json(['ok' => true], 201);
    })->middleware('throttle:30,1');
    Route::get('/workspace/card-order', function (Request $request) {
        abort_unless($request->user()->is_active, 403);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        $path = 'workspace-tool-order.json';
        return response()->json(['order' => $disk->exists($path) ? $disk->json($path) : []])->header('Cache-Control', 'private, no-store');
    });

    Route::post('/workspace/card-order', function (Request $request) {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
        $validated = $request->validate([
            'order' => ['present', 'array', 'max:100'],
            'order.*' => ['required', 'string', 'max:100', 'distinct'],
        ]);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        // Write atomically so concurrent readers never see a partially written order.
        \Illuminate\Support\Facades\File::replace($disk->path('workspace-tool-order.json'), json_encode(array_values($validated['order']), JSON_THROW_ON_ERROR));
        return response()->json(['order' => $validated['order']]);
    });
});

Route::get('/workspace/branding', [\App\Http\Controllers\WorkspaceBrandingController::class, 'show'])->withoutMiddleware($withoutAccount);
Route::post('/workspace/branding', [\App\Http\Controllers\WorkspaceBrandingController::class, 'update'])->middleware('auth');
Route::get('/workspace/search', \App\Http\Controllers\WorkspaceSearchController::class)->middleware(['auth', 'throttle:60,1']);

Route::post('/workspace/branding/logo', [\App\Http\Controllers\WorkspaceBrandingController::class, 'logo'])->middleware('auth');

Route::post('/workspace/profile', [\App\Http\Controllers\ProfileController::class, 'update'])->middleware('auth');
Route::get('/workspace/appearance', [\App\Http\Controllers\SectionAppearanceController::class, 'index'])->withoutMiddleware($withoutAccount);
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

Route::get('/workspace/meta-ads/settings', [\App\Http\Controllers\MetaAdsSettingsController::class, 'show'])->middleware('auth');
Route::post('/workspace/meta-ads/settings', [\App\Http\Controllers\MetaAdsSettingsController::class, 'save'])->middleware(['auth', 'throttle:20,1']);
// A limit without a name shares one counter per person with every other unnamed limit, images included.
Route::middleware(['auth', 'throttle:60,1,meta-ads:'])->group(function () {
    Route::post('/workspace/meta-ads/test', [\App\Http\Controllers\MetaAdsController::class, 'test']);
    Route::get('/workspace/meta-ads/pages', [\App\Http\Controllers\MetaAdsController::class, 'pages']);
    Route::get('/workspace/meta-ads/campaigns', [\App\Http\Controllers\MetaAdsController::class, 'campaigns']);
});

Route::get('/workspace/meta-ads/users/{user}', [\App\Http\Controllers\MetaAdsController::class, 'assignments'])->middleware('auth');
Route::post('/workspace/meta-ads/users/{user}', [\App\Http\Controllers\MetaAdsController::class, 'saveAssignments'])->middleware('auth');

Route::get('/workspace/meta-ads/clients', [\App\Http\Controllers\MetaAdsController::class, 'clients'])->middleware('auth');
Route::get('/workspace/meta-ads/report', [\App\Http\Controllers\MetaAdsController::class, 'report'])->middleware(['auth', 'throttle:60,1,meta-ads:']);

Route::match(['get', 'post'], '/workspace/seo', function (Request $request) {
    if ($request->isMethod('post')) {
        abort_unless($request->user()?->is_active && $request->user()->isSuperAdmin(), 403);
        $data = $request->validate([
            'title' => 'required|string|max:120',
            'description' => 'nullable|string|max:500',
            'favicon' => ['nullable', 'string', 'max:2048', function ($attribute, $value, $fail) {
                if (!preg_match('~^/clients-calendar/workspace/seo-image/[a-f0-9]{64}[.](png|jpg|webp)$~D', $value)) {
                    $rule = \Illuminate\Support\Facades\Validator::make([$attribute => $value], [$attribute => 'url:https']);
                    if ($rule->fails()) $fail('Use an HTTPS image URL.');
                }
            }],
            'favicon_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:2048|dimensions:max_width=4096,max_height=4096',
            'image' => ['nullable', 'string', 'max:2048', function ($attribute, $value, $fail) {
                if (!preg_match('~^/clients-calendar/workspace/seo-image/[a-f0-9]{64}[.](png|jpg|webp)$~D', $value)) {
                    $rule = \Illuminate\Support\Facades\Validator::make([$attribute => $value], [$attribute => 'url:https']);
                    if ($rule->fails()) $fail('Use an HTTPS image URL.');
                }
            }],
            'image_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:2048|dimensions:max_width=4096,max_height=4096',
            'image_alt' => 'nullable|string|max:300',
            'canonical' => 'nullable|url:https|max:2048',
            'theme_color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'robots' => 'required|in:noindex,nofollow,index,follow',
        ]);
        foreach (['favicon', 'image'] as $field) {
            $file = $request->file($field.'_file');
            unset($data[$field.'_file']);
            if (!$file) continue;
            $extension = match ($file->getMimeType()) {
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
                default => abort(422, 'Unsupported image format.'),
            };
            $name = hash_file('sha256', $file->getPathname()).'.'.$extension;
            abort_unless($file->storeAs('workspace-seo', $name, 'local'), 500, 'Could not save the image.');
            $data[$field] = '/clients-calendar/workspace/seo-image/'.$name;
        }
        \App\Models\Setting::set('workspace_seo', json_encode($data, JSON_THROW_ON_ERROR));
        return response()->json($data);
    }
    return response()->json(json_decode(\App\Models\Setting::get('workspace_seo', '{}'), true) ?: (object) []);
});

Route::get('/workspace/seo-image/{file}', function (string $file) {
    $disk = \Illuminate\Support\Facades\Storage::disk('local');
    $path = 'workspace-seo/'.$file;
    abort_unless($disk->exists($path), 404);
    $type = match (pathinfo($file, PATHINFO_EXTENSION)) {
        'jpg' => 'image/jpeg',
        'png' => 'image/png',
        'webp' => 'image/webp',
    };
    return $disk->response($path, null, [
        'Content-Type' => $type,
        'Cache-Control' => 'public, max-age=31536000, immutable',
        'X-Content-Type-Options' => 'nosniff',
    ]);
})->where('file', '[a-f0-9]{64}[.](png|jpg|webp)');

Route::post('/workspace/profile/email-code', [\App\Http\Controllers\ProfileController::class, 'emailCode'])->middleware(['auth', 'throttle:3,1']);

Route::get('/workspace/storage', [\App\Http\Controllers\WorkspaceStorageController::class, 'index'])->middleware(['auth', 'throttle:6,1']);

// ---- Notification sounds for the Viola phone apps ----
// Public (the apps download the active sound; sounds are not sensitive).
Route::get('/workspace/notification-sounds/active', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'active'])->middleware('throttle:120,1');
Route::get('/workspace/notification-sounds/file/{id}.wav', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'file'])->whereNumber('id')->middleware('throttle:120,1');
Route::post('/workspace/notification-sounds/installed', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'installed'])->middleware('throttle:30,1')
    ->withoutMiddleware([\Illuminate\Foundation\Http\Middleware\VerifyCsrfToken::class, \Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class]);
// Super-admin dashboard + API.
Route::middleware('auth')->group(function () {
    Route::get('/workspace/notification-sounds', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'page']);
    Route::get('/workspace/notification-sounds/list', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'index']);
    Route::post('/workspace/notification-sounds', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'store'])->middleware('throttle:20,1');
    Route::post('/workspace/notification-sounds/{id}/activate', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'activate'])->whereNumber('id');
    Route::post('/workspace/notification-sounds/{id}/test', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'test'])->whereNumber('id')->middleware('throttle:6,1');
    Route::delete('/workspace/notification-sounds/{id}', [\App\Http\Controllers\WorkspaceNotificationSoundController::class, 'destroy'])->whereNumber('id');
});
