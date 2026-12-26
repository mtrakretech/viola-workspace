<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\CalendarController;
use App\Http\Controllers\CalendarScheduleImportController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProductionTeamController;
use App\Http\Controllers\ProductionReportController;
use App\Http\Controllers\ActivityLogController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Redirect root to dashboard
Route::get('/', function () {
    if (auth()->user()?->isProductionOnly()) {
        return redirect()->route('production-team.index');
    }
    return redirect()->route('dashboard');
});

// Authenticated routes
Route::middleware(['auth'])->group(function () {

    Route::get('/credits', fn () => Inertia::render('Credits'))->name('credits');

    Route::middleware(['staff', 'permission:view-production-team'])->group(function () {
        Route::get('/production-team', [ProductionTeamController::class, 'index'])->name('production-team.index');
        Route::get('/production-team/{client}', [ProductionTeamController::class, 'show'])->name('production-team.show');
        Route::put('/production-team/{client}/plan', [ProductionTeamController::class, 'updatePlan'])->name('production-team.plan');
        Route::post('/production-team/{client}/extra', [ProductionTeamController::class, 'addExtra'])
            ->middleware('permission:fill-production-team')->name('production-team.extra');
        Route::post('/production-team/{client}/entries', [ProductionTeamController::class, 'updateEntry'])
            ->middleware('permission:fill-production-team')->name('production-team.entries.create');
        Route::put('/production-team/{client}/entries/{position}', [ProductionTeamController::class, 'updateEntry'])
            ->whereNumber('position')->middleware('permission:fill-production-team')->name('production-team.entries');
        Route::post('/production-team/{client}/entries/{position}/notify', [ProductionTeamController::class, 'notifyEntry'])
            ->whereNumber('position')->middleware(['permission:fill-production-team', 'throttle:30,1']);
    });

    Route::get('/reports', [ReportController::class, 'index'])->name('reports.index');

    // Dashboard
        Route::get('/activity-logs', [ActivityLogController::class, 'index'])->name('activity-logs.index');
        Route::get('/activity-logs/{log}/files/{file}', [ActivityLogController::class, 'file'])->where('file', '[a-f0-9]{64}')->name('activity-logs.file');
        Route::get('/activity-logs/feed', [ActivityLogController::class, 'feed'])->name('activity-logs.feed');
    Route::get('/weather/{city}', \App\Http\Controllers\DashboardWeatherController::class)->middleware('throttle:30,1');
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::post('/tasks/{task}/reminder', [\App\Http\Controllers\TaskReminderController::class, 'store'])->middleware('throttle:30,1');
    Route::post('/calendar/reminders/{reminder}/complete', [\App\Http\Controllers\CalendarReminderController::class, 'complete']);
    Route::get('/calendar/reminders/{reminder}', [\App\Http\Controllers\CalendarReminderController::class, 'edit'])->middleware('throttle:60,1,reminder-edit:');
    Route::put('/calendar/reminders/{reminder}', [\App\Http\Controllers\CalendarReminderController::class, 'update'])->middleware('throttle:30,1,reminder-update:');
    Route::delete('/calendar/reminders/{reminder}', [\App\Http\Controllers\CalendarReminderController::class, 'destroy']);
    Route::post('/calendar/reminders', [\App\Http\Controllers\CalendarReminderController::class, 'store'])->middleware('throttle:30,1');

    // Calendar
    Route::get('/calendar', [CalendarController::class, 'index'])->name('calendar.index');
    Route::put('/tasks/{task}/complete', [TaskController::class, 'complete'])->name('tasks.complete');
    Route::get('/clients', [ClientController::class, 'index'])->name('clients.index');
    Route::get('/clients/{client}', [ClientController::class, 'show'])->name('clients.show');
    Route::post('/clients/{client}/assets', [\App\Http\Controllers\WorkspaceClientAssetController::class, 'store']);
    Route::post('/clients/{client}/assets/entries', [\App\Http\Controllers\WorkspaceClientAssetController::class, 'storeEntry']);
    Route::get('/clients/{client}/assets/original-logo', [\App\Http\Controllers\WorkspaceClientAssetController::class, 'originalLogo']);
    Route::get('/clients/{client}/assets/{asset}/media', [\App\Http\Controllers\WorkspaceClientAssetController::class, 'media'])->whereNumber('asset');
    Route::get('/clients/{client}/assets/{asset}/preview', [\App\Http\Controllers\WorkspaceClientAssetController::class, 'preview'])->whereNumber('asset');
    Route::get('/clients/{client}/assets/{asset}', [\App\Http\Controllers\WorkspaceClientAssetController::class, 'download'])->whereNumber('asset');
    Route::delete('/clients/{client}/assets/{asset}', [\App\Http\Controllers\WorkspaceClientAssetController::class, 'destroy'])->whereNumber('asset');

    Route::middleware(\App\Http\Middleware\EnsureWorkspaceSpacesAccess::class)->group(function () {
        Route::get('/spaces', [\App\Http\Controllers\SpaceController::class, 'index']);
        Route::post('/spaces', [\App\Http\Controllers\SpaceController::class, 'create']);
        Route::get('/spaces/files/{node}', [\App\Http\Controllers\SpaceController::class, 'file']);
        Route::get('/spaces/assets/{asset}', [\App\Http\Controllers\SpaceController::class, 'assetFile']);
        Route::get('/spaces/{space}', [\App\Http\Controllers\SpaceController::class, 'show']);
        Route::put('/spaces/{space}', [\App\Http\Controllers\SpaceController::class, 'rename']);
        Route::delete('/spaces/{space}', [\App\Http\Controllers\SpaceController::class, 'deleteSpace']);
        Route::post('/spaces/{space}/nodes', [\App\Http\Controllers\SpaceController::class, 'store']);
        Route::post('/spaces/{space}/connections', [\App\Http\Controllers\SpaceController::class, 'connect']);
        Route::put('/spaces/{space}/connections/history', [\App\Http\Controllers\SpaceController::class, 'historyConnection']);
        Route::delete('/spaces/{space}/connections/{connection}', [\App\Http\Controllers\SpaceController::class, 'disconnect']);
        Route::put('/spaces/{space}/nodes/{node}', [\App\Http\Controllers\SpaceController::class, 'update']);
        Route::put('/spaces/{space}/nodes/{node}/history-content', [\App\Http\Controllers\SpaceController::class, 'historyContent']);
        Route::put('/spaces/{space}/nodes/{node}/history-position', [\App\Http\Controllers\SpaceController::class, 'historyPosition']);
        Route::put('/spaces/{space}/nodes/{node}/history-task', [\App\Http\Controllers\SpaceController::class, 'historyTask']);
        Route::post('/spaces/{space}/nodes/{node}/duplicate', [\App\Http\Controllers\SpaceController::class, 'duplicate']);
        Route::post('/spaces/{space}/nodes/{node}/library', [\App\Http\Controllers\SpaceController::class, 'saveLibrary']);
        Route::post('/spaces/{space}/library/{item}', [\App\Http\Controllers\SpaceController::class, 'insertLibrary']);
        Route::post('/spaces/{space}/nodes/{node}/file', [\App\Http\Controllers\SpaceController::class, 'upload']);
        Route::post('/spaces/{space}/nodes/{node}/assets', [\App\Http\Controllers\SpaceController::class, 'asset']);
        Route::delete('/spaces/{space}/nodes/{node}', [\App\Http\Controllers\SpaceController::class, 'destroy']);
        Route::post('/spaces/{space}/tasks', [\App\Http\Controllers\SpaceController::class, 'task']);
        Route::put('/spaces/{space}/tasks/{node}', [\App\Http\Controllers\SpaceController::class, 'updateTask']);
    });

    Route::middleware(['staff', 'standard-area'])->group(function () {
        Route::post('/calendar/import-schedule', [CalendarScheduleImportController::class, 'store'])
            ->name('calendar.import-schedule')
            ->middleware('permission:create-tasks');
        Route::delete('/calendar/import-schedule/{importId}', [CalendarScheduleImportController::class, 'destroy'])
            ->whereUuid('importId')
            ->name('calendar.import-schedule.destroy')
            ->middleware('permission:create-tasks');
        Route::get('/settings/telegram', [\App\Http\Controllers\TelegramSettingsController::class, 'index'])->name('telegram.index');
        Route::put('/settings/telegram', [\App\Http\Controllers\TelegramSettingsController::class, 'update']);
        Route::post('/settings/telegram/verify', [\App\Http\Controllers\TelegramSettingsController::class, 'verify'])->middleware('throttle:10,1');
        Route::post('/settings/telegram/discover', [\App\Http\Controllers\TelegramSettingsController::class, 'discover'])->middleware('throttle:10,1');
        Route::post('/settings/telegram/preview', [\App\Http\Controllers\TelegramSettingsController::class, 'preview'])->middleware('throttle:30,1');
        Route::post('/settings/telegram/templates', [\App\Http\Controllers\TelegramSettingsController::class, 'saveTemplate']);
        Route::put('/settings/telegram/templates/{template}', [\App\Http\Controllers\TelegramSettingsController::class, 'saveTemplate']);
        Route::delete('/settings/telegram/templates/{template}', [\App\Http\Controllers\TelegramSettingsController::class, 'destroyTemplate']);
        Route::post('/settings/telegram/templates/{template}/assign', [\App\Http\Controllers\TelegramSettingsController::class, 'assignTemplate']);
        Route::put('/settings/telegram/users/{user}/usernames', [\App\Http\Controllers\TelegramSettingsController::class, 'saveUserUsernames']);
        Route::post('/settings/telegram/users/bulk-usernames', [\App\Http\Controllers\TelegramSettingsController::class, 'bulkAddUserUsernames']);
        Route::post('/settings/telegram/users/clear-assignments', [\App\Http\Controllers\TelegramSettingsController::class, 'clearUserAssignments']);
        Route::post('/settings/telegram/destinations/{destination}/template-test', [\App\Http\Controllers\TelegramSettingsController::class, 'templateTest'])->middleware('throttle:10,1');
        Route::post('/settings/telegram/destinations', [\App\Http\Controllers\TelegramSettingsController::class, 'destination']);
        Route::put('/settings/telegram/destinations/{destination}', [\App\Http\Controllers\TelegramSettingsController::class, 'destination']);
        Route::delete('/settings/telegram/destinations/{destination}', [\App\Http\Controllers\TelegramSettingsController::class, 'destroy']);
        Route::post('/settings/telegram/destinations/{destination}/test', [\App\Http\Controllers\TelegramSettingsController::class, 'test'])->middleware('throttle:10,1');
        Route::post('/settings/telegram/deliveries/{delivery}/retry', [\App\Http\Controllers\TelegramSettingsController::class, 'retry'])->middleware('throttle:10,1');

        // Late work (super admin)
        Route::get('/reports/late-work', [\App\Http\Controllers\LateWorkController::class, 'index'])->name('reports.late-work');
        Route::post('/reports/late-work/complete', [\App\Http\Controllers\LateWorkController::class, 'complete'])->middleware('throttle:30,1,late-work:');
        Route::post('/reports/late-work/handover', [\App\Http\Controllers\LateWorkController::class, 'handover'])->middleware('throttle:30,1,late-work:');

        Route::get('/reports/production-team', [ProductionReportController::class, 'index'])->name('reports.production-team');
        Route::get('/reports/production-team/export', [ProductionReportController::class, 'export'])->name('reports.production-team.export');

        Route::put('/tasks/{task}/published', [TaskController::class, 'published'])->name('tasks.published');

        // Tasks
        Route::get('/tasks', fn () => redirect()->route('calendar.index'))->name('tasks.index');
        Route::post('/tasks', [TaskController::class, 'store'])->name('tasks.store');
        Route::post('/tasks/batch', [TaskController::class, 'storeBatch'])->name('tasks.batch');
        Route::get('/tasks/{task}/references/{reference}', [TaskController::class, 'reference'])->name('tasks.reference');
        Route::get('/tasks/{task}/references/{reference}/preview', [TaskController::class, 'referencePreview'])->name('tasks.reference.preview');
        Route::put('/tasks/{task}', [TaskController::class, 'update'])->name('tasks.update');
        Route::delete('/tasks/{task}', [TaskController::class, 'destroy'])->name('tasks.destroy');
        Route::post('/tasks/{task}/prepare', [TaskController::class, 'prepare'])->name('tasks.prepare');
        Route::post('/tasks/{task}/produce', [TaskController::class, 'produce'])->name('tasks.produce');
        Route::put('/tasks/{task}/revert', [TaskController::class, 'revert'])->name('tasks.revert');

        // Clients
        Route::post('/clients', [ClientController::class, 'store'])->name('clients.store')
            ->middleware('permission:create-clients');
        Route::put('/clients/{client}', [ClientController::class, 'update'])->name('clients.update')
            ->middleware('permission:edit-clients');
        Route::put('/clients/{client}/monthly-targets', [ClientController::class, 'updateMonthlyTarget'])->name('clients.monthly-targets')
            ->middleware('permission:edit-clients');
        Route::delete('/clients/{client}', [ClientController::class, 'destroy'])->name('clients.destroy')
            ->middleware('permission:delete-clients');

        // Users
        Route::get('/users', [UserController::class, 'index'])->name('users.index')
            ->middleware('permission:view-users');
        Route::post('/users', [UserController::class, 'store'])->name('users.store')
            ->middleware('permission:create-users');
        Route::put('/users/{user}', [UserController::class, 'update'])->name('users.update')
            ->middleware('permission:edit-users');
        Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('users.destroy')
            ->middleware('permission:delete-users');

        // Roles
        Route::get('/roles', [RoleController::class, 'index'])->name('roles.index')
            ->middleware('permission:view-roles');
        Route::post('/roles', [RoleController::class, 'store'])->name('roles.store')
            ->middleware('permission:create-roles');
        Route::put('/roles/{role}', [RoleController::class, 'update'])->name('roles.update')
            ->middleware('permission:edit-roles');
        Route::delete('/roles/{role}', [RoleController::class, 'destroy'])->name('roles.destroy')
            ->middleware('permission:delete-roles');

        // Settings
        Route::get('/settings', [SettingController::class, 'index'])->name('settings.index')
            ->middleware('permission:view-settings');
        Route::put('/settings', [SettingController::class, 'update'])->name('settings.update')
            ->middleware('permission:edit-settings');
        Route::post('/settings/logo', [SettingController::class, 'uploadLogo'])->name('settings.logo')
            ->middleware('permission:edit-settings');
    });

    // Every signed-in account can edit its own profile and avatar.
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::delete('/profile/avatar', [ProfileController::class, 'removeAvatar'])->name('profile.avatar.remove');
    Route::post('/profile/avatar', [ProfileController::class, 'updateAvatar'])->name('profile.avatar');

    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
