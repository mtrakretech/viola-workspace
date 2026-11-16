<?php

namespace App\Http\Controllers;

use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CalendarReminderController extends Controller
{
    public function store(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active && !$user->isClient() && ($user->isSuperAdmin() || $user->hasRole('content-writer')), 403);
        $data = $request->validate([
            'client_id' => ['required', 'integer', Rule::in($user->workspaceClients()->pluck('id')->all())],
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'note' => ['required', 'string', 'max:1000'],
            'date' => ['required', 'date_format:Y-m-d'],
            'time' => ['required', 'date_format:H:i'],
        ]);
        if (trim($data['note']) === '') throw \Illuminate\Validation\ValidationException::withMessages(['note' => 'Enter a reminder note.']);
        $recipient = User::findOrFail($data['user_id']);
        abort_if($recipient->isClient(), 422, 'Choose a staff member.');
        $when = Carbon::createFromFormat('!Y-m-d H:i', $data['date'].' '.$data['time'], 'Asia/Baghdad');
        if (!$when || !$when->isFuture()) throw \Illuminate\Validation\ValidationException::withMessages(['time' => 'Choose a future date and time.']);
        DB::table('calendar_reminders')->insert(['created_by' => $user->id, 'user_id' => $recipient->id, 'client_id' => $data['client_id'], 'note' => trim($data['note']), 'remind_at' => $when, 'created_at' => now(), 'updated_at' => now()]);
        return back();
    }

    public static function visible(User $user, Carbon $start, Carbon $end)
    {
        if ($user->isClient()) return collect();
        return DB::table('calendar_reminders as reminders')
            ->join('users', 'users.id', '=', 'reminders.user_id')
            ->join('clients', 'clients.id', '=', 'reminders.client_id')
            ->whereBetween('reminders.remind_at', [$start->copy()->startOfDay(), $end->copy()->endOfDay()])
            ->when(!$user->isSuperAdmin(), fn ($query) => $query->where(fn ($q) => $q->where('reminders.user_id', $user->id)->orWhere('reminders.created_by', $user->id)))
            ->orderBy('reminders.remind_at')
            ->get(['reminders.id', 'reminders.note', 'reminders.remind_at', 'reminders.user_id', 'reminders.client_id', 'users.name as employee', 'clients.name as client'])
            ->map(function ($row) {
                $row->client_logo = \App\Models\Client::find($row->client_id)?->main_logo_url;
                $row->employee_avatar = User::find($row->user_id)?->avatar_url;
                return $row;
            });
    }
}
