<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\ReminderHistory;
use Illuminate\Http\Request;

class ReminderHistoryController extends Controller
{
    /** Everyone sees their own. A super admin can open anyone's. */
    public function __invoke(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        $data = $request->validate(['user' => 'nullable|integer']);
        $admin = $user->isSuperAdmin();
        $target = empty($data['user']) ? $user : User::findOrFail($data['user']);
        abort_unless($admin || $target->id === $user->id, 403);
        $team = $admin ? User::where('is_active', true)->whereDoesntHave('roles', fn ($roles) => $roles->where('slug', 'client'))->orderBy('name')->get(['id', 'name']) : [];
        return response()->json(['user' => $target->id, 'reminders' => ReminderHistory::for($target, $user), 'team' => $team])->header('Cache-Control', 'no-store, private');
    }
}
