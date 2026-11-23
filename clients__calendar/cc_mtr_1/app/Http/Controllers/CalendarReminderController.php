<?php

namespace App\Http\Controllers;

use App\Models\Client;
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
        abort_unless($user->is_active, 403);
        if (!$user->canCreateCalendarTasks()) $request->merge(['user_id' => $user->id]);
        $data = $request->validate([
            'client_id' => ['required', 'integer', Rule::in($user->workspaceClients()->pluck('id')->all())],
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'note' => ['required', 'string', 'max:1000'],
            'date' => ['required', 'date_format:Y-m-d'],
            'time' => ['required', 'date_format:H:i'],
        ]);
        if (trim($data['note']) === '') throw \Illuminate\Validation\ValidationException::withMessages(['note' => 'Enter a reminder note.']);
        $recipient = User::findOrFail($data['user_id']);
        abort_if($recipient->isClient() && $recipient->id !== $user->id, 422, 'Choose a staff member.');
        $when = Carbon::createFromFormat('!Y-m-d H:i', $data['date'].' '.$data['time'], 'Asia/Baghdad');
        if (!$when || !$when->isFuture()) throw \Illuminate\Validation\ValidationException::withMessages(['time' => 'Choose a future date and time.']);
        DB::table('calendar_reminders')->insert(['created_by' => $user->id, 'user_id' => $recipient->id, 'client_id' => $data['client_id'], 'note' => trim($data['note']), 'remind_at' => $when, 'created_at' => now(), 'updated_at' => now()]);
        return back();
    }

    public function destroy(Request $request, int $reminder)
    {
        DB::transaction(function () use ($request, $reminder) {
            $row = DB::table('calendar_reminders')->where('id', $reminder)->lockForUpdate()->first();
            abort_unless($row, 404);
            $user = $request->user();
            abort_unless($user->is_active && ($user->isSuperAdmin() || $row->created_by == $user->id || $row->user_id == $user->id), 403);
            DB::table('calendar_reminders')->where('id', $reminder)->delete();
        });
        return back();
    }

    public function complete(Request $request, int $reminder)
    {
        DB::transaction(function () use ($request, $reminder) {
            $row = DB::table('calendar_reminders')->where('id', $reminder)->lockForUpdate()->first();
            abort_unless($row, 404);
            $user = $request->user();
            abort_unless($user->is_active && $row->user_id == $user->id, 403);
            DB::table('calendar_reminders')->where('id', $reminder)->delete();
        });
        return back();
    }

    public static function visible(User $user, Carbon $start, Carbon $end, bool $sharedDashboard = false)
    {
        if (!$user->is_active) return collect();
        if ($user->isClient()) $sharedDashboard = false;
        $reminders = DB::table('calendar_reminders as reminders')
            ->join('users', 'users.id', '=', 'reminders.user_id')
            ->join('clients', 'clients.id', '=', 'reminders.client_id')
            ->whereBetween('reminders.remind_at', [$start->copy()->startOfDay(), $end->copy()->endOfDay()])
            ->when(!$sharedDashboard, fn ($query) => $query->where('reminders.user_id', $user->id))
            ->where(fn ($query) => $query->whereNull('reminders.delivered_at')->orWhere('reminders.delivered_at', '>', now()->subMinutes(5)))
            ->orderBy('reminders.remind_at')
            ->get(['reminders.id', 'reminders.note', 'reminders.remind_at', 'reminders.user_id', 'reminders.client_id', 'users.name as employee', 'clients.name as client']);

        if ($reminders->isEmpty()) return $reminders;

        $clients = Client::whereIn('id', $reminders->pluck('client_id')->unique())->get()->keyBy('id');
        $employees = User::whereIn('id', $reminders->pluck('user_id')->unique())->get()->keyBy('id');

        return $reminders->map(function ($row) use ($clients, $employees) {
            $row->client_logo = $clients->get($row->client_id)?->main_logo_url;
            $row->client_primary_color = $clients->get($row->client_id)?->print_primary_color;
            $row->employee_avatar = $employees->get($row->user_id)?->avatar_url;
            return $row;
        });
    }
}
