<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\User;
use App\Support\ReminderDelivery;
use App\Support\ReminderHistory;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CalendarReminderController extends Controller
{
    public function store(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        if (!$user->canCreateCalendarTasks()) $request->merge(['user_id' => $user->id, 'user_ids' => [$user->id]]);
        [$recipients, $row, $when] = $this->read($request, $user);
        if (!$when->isFuture()) throw ValidationException::withMessages(['time' => 'Choose a future date and time.']);
        $row += ['created_by' => $user->id, 'group_id' => (string) Str::uuid()];
        DB::transaction(function () use ($recipients, $row) {
            foreach ($recipients as $recipient) $this->assign($recipient, $row);
        });
        return back();
    }

    /** What the edit window needs. Home does not carry the client and staff lists, so they come only when someone edits. */
    public function edit(Request $request, int $reminder)
    {
        $user = $request->user();
        $row = $this->own($user, $reminder);
        $at = Carbon::parse($row->remind_at, 'Asia/Baghdad');
        $users = $this->group($row)->pluck('user_id');
        $clients = $this->clients($user, $row);
        return response()->json([
            'reminder' => ['id' => $row->id, 'client_id' => $row->client_id, 'subject_name' => $row->subject_name, 'note' => $row->note, 'date' => $at->toDateString(), 'time' => $at->format('H:i'), 'user_ids' => $users],
            'clients' => $clients->map(fn ($client) => ['id' => $client->id, 'name' => $client->name, 'main_logo_url' => $client->main_logo_url])->values(),
            'can_assign' => $user->canCreateCalendarTasks(),
            'employees' => $user->canCreateCalendarTasks()
                ? User::where('is_active', true)->where(fn ($q) => $q->whereDoesntHave('roles', fn ($roles) => $roles->where('slug', 'client'))->orWhereIn('id', $users))->orderBy('name')->get()->map(fn ($person) => ['id' => $person->id, 'name' => $person->name, 'avatar_url' => $person->avatar_url])
                : [],
        ]);
    }

    /** Only the person who added a reminder or a super admin changes it, for everyone it is still open for. */
    public function update(Request $request, int $reminder)
    {
        $user = $request->user();
        DB::transaction(function () use ($request, $user, $reminder) {
            $old = $this->own($user, $reminder, lock: true);
            $rows = $this->group($old, lock: true);
            // Staff who may not assign others keep the people as they are.
            if (!$user->canCreateCalendarTasks()) $request->merge(['user_ids' => $rows->pluck('user_id')->all()]);
            [$recipients, $row, $when] = $this->read($request, $user, $old);
            $moved = !$when->equalTo(Carbon::parse($old->remind_at, 'Asia/Baghdad'));
            if ($moved && !$when->isFuture()) throw ValidationException::withMessages(['time' => 'Choose a future date and time.']);
            // It stays the reminder of the person who added it, also when a super admin corrects it.
            $row += ['created_by' => $old->created_by, 'group_id' => $old->group_id ?? (string) Str::uuid()];

            foreach ($rows as $item) {
                if (!$recipients->contains('id', $item->user_id)) {
                    ReminderHistory::close($item, 'removed', $user->id);
                    DB::table('calendar_reminders')->where('id', $item->id)->delete();
                    continue;
                }
                // A new time is asked again; the same time is not.
                $change = $row + ['updated_at' => now()] + ($moved ? ['delivered_at' => null] : []);
                // An iPhone card keeps the logo and colours it started with, so another client needs a new card: a new id.
                if ($row['client_id'] != $item->client_id) {
                    DB::table('calendar_reminders')->where('id', $item->id)->delete();
                    DB::table('calendar_reminders')->insert($change + collect((array) $item)->except('id')->all());
                } else DB::table('calendar_reminders')->where('id', $item->id)->update($change);
            }
            foreach ($recipients->whereNotIn('id', $rows->pluck('user_id')) as $recipient) $this->assign($recipient, $row);
        });
        return back();
    }

    private function own(User $user, int $reminder, bool $lock = false): object
    {
        $row = DB::table('calendar_reminders')->where('id', $reminder)->when($lock, fn ($q) => $q->lockForUpdate())->first();
        abort_unless($row, 404);
        abort_unless($user->is_active && ($row->created_by == $user->id || $user->isSuperAdmin()), 403);
        return $row;
    }

    private function group(object $row, bool $lock = false)
    {
        return DB::table('calendar_reminders')->when($row->group_id, fn ($q) => $q->where('group_id', $row->group_id), fn ($q) => $q->where('id', $row->id))
            ->when($lock, fn ($q) => $q->lockForUpdate())->get();
    }

    /** This person's clients, and the one the reminder already has. */
    private function clients(User $user, ?object $old = null)
    {
        $clients = $user->workspaceClients()->orderBy('name')->get();
        if ($old?->client_id && !$clients->contains('id', $old->client_id) && $current = Client::find($old->client_id)) $clients->push($current);
        return $clients;
    }

    private function assign(User $recipient, array $row): void
    {
        DB::table('calendar_reminders')->insert($row + ['user_id' => $recipient->id, 'created_at' => now(), 'updated_at' => now()]);
        $client = Client::find($row['client_id']);
        ReminderDelivery::send($row['created_by'], $recipient->id, $client?->name ?? $row['subject_name'], $row['note'], $recipient->name, $row['remind_at']->format('Y-m-d H:i:s'), $client?->main_logo_url, 'created');
    }

    /** @return array{0: \Illuminate\Support\Collection, 1: array, 2: Carbon} who it is for, its columns, its time */
    private function read(Request $request, User $user, ?object $old = null): array
    {
        $clients = $this->clients($user, $old);
        $data = $request->validate([
            'subject_name' => ['nullable', 'string', 'max:200'],
            'client_id' => ['nullable', 'required_without:subject_name', 'integer', Rule::in($clients->pluck('id')->all())],
            'user_ids' => ['sometimes', 'array', 'min:1', 'max:50'],
            // Someone who has left stays on an existing reminder; nobody inactive is added.
            'user_ids.*' => ['required', 'integer', 'distinct', Rule::exists('users', 'id')->where(fn ($q) => $q->where(fn ($q) => $q->where('is_active', true)->when($old, fn ($q) => $q->orWhereIn('id', $this->group($old)->pluck('user_id')))))],
            'user_id' => ['nullable', 'required_without:user_ids', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'note' => ['required', 'string', 'max:1000'],
            'date' => ['required', 'date_format:Y-m-d'],
            'time' => ['required', 'date_format:H:i'],
        ]);
        if (trim($data['note']) === '') throw ValidationException::withMessages(['note' => 'Enter a reminder note.']);
        $recipients = User::whereIn('id', $data['user_ids'] ?? [$data['user_id']])->get();
        foreach ($recipients as $recipient) abort_if($recipient->isClient() && $recipient->id !== $user->id, 422, 'Choose a staff member.');
        $subject = trim($data['subject_name'] ?? '');
        $client = $data['client_id'] ?? null;
        if (!$client && $subject === '') throw ValidationException::withMessages(['subject_name' => 'Enter a person or place name, or select a client.']);
        // A typed title that is a client's name (any capitals/spacing) is that client: link it,
        // so its logo and name come from the client everywhere.
        $client = $client ?: self::clientNamed($subject, $clients)?->id;
        $when = Carbon::createFromFormat('!Y-m-d H:i', $data['date'].' '.$data['time'], 'Asia/Baghdad');
        return [$recipients, ['client_id' => $client, 'subject_name' => $client ? null : $subject, 'note' => trim($data['note']), 'remind_at' => $when], $when];
    }

    public function destroy(Request $request, int $reminder)
    {
        DB::transaction(function () use ($request, $reminder) {
            $row = DB::table('calendar_reminders')->where('id', $reminder)->lockForUpdate()->first();
            abort_unless($row, 404);
            $user = $request->user();
            abort_unless($user->is_active && ($user->isSuperAdmin() || $row->created_by == $user->id || $row->user_id == $user->id), 403);
            $query = DB::table('calendar_reminders');
            if ($row->group_id && ($user->isSuperAdmin() || $row->created_by == $user->id)) $query->where('group_id', $row->group_id);
            else $query->where('id', $reminder);
            foreach ($query->lockForUpdate()->get() as $item) ReminderHistory::close($item, 'removed', $user->id);
            $query->delete();
        });
        return back();
    }

    public function complete(Request $request, int $reminder)
    {
        DB::transaction(function () use ($request, $reminder) {
            $row = DB::table('calendar_reminders')->where('id', $reminder)->lockForUpdate()->first();
            abort_unless($row, 404);
            $user = $request->user();
            // The person the reminder is for finishes their own part. The person who added it or a super
            // admin, when not assigned, can finish it for the others; managers and other staff cannot.
            $own = $row->user_id == $user->id;
            abort_unless($user->is_active && !$user->isClient() && ($own || $row->created_by == $user->id || $user->isSuperAdmin()), 403);
            if (!Carbon::parse($row->remind_at, 'Asia/Baghdad')->isPast()) throw ValidationException::withMessages(['reminder' => 'This reminder can only be completed after its scheduled time.']);
            $client = Client::find($row->client_id);
            // Finishing for others closes the whole group, so it does not come back once per person.
            $rows = !$own && $row->group_id
                ? DB::table('calendar_reminders')->where('group_id', $row->group_id)->lockForUpdate()->get()
                : collect([$row]);
            foreach ($rows as $item) {
                ReminderDelivery::send($user->id, $item->user_id, $client?->name ?? $item->subject_name ?? 'Reminder', $item->note, User::find($item->user_id)?->name ?? '', $item->remind_at, $client?->main_logo_url, 'completed');
                ReminderHistory::close($item, 'done', $user->id);
            }
            DB::table('calendar_reminders')->whereIn('id', $rows->pluck('id'))->delete();
        });
        return back();
    }

    public static function visible(User $user, Carbon $start, Carbon $end, bool $sharedDashboard = false)
    {
        if (!$user->is_active) return collect();
        if ($user->isClient()) $sharedDashboard = false;
        $reminders = DB::table('calendar_reminders as reminders')
            ->join('users', 'users.id', '=', 'reminders.user_id')
            ->leftJoin('clients', 'clients.id', '=', 'reminders.client_id')
            ->where(fn ($q) => $q->whereNull('reminders.client_id')->orWhere('clients.is_active', true))
            ->whereBetween('reminders.remind_at', [$start->copy()->startOfDay(), $end->copy()->endOfDay()])
            // Reminders are team-only: a client account sees only its own personal reminders.
            ->when($user->isClient(), fn ($q) => $q->where('reminders.user_id', $user->id))
            ->when(!$user->isClient() && !$sharedDashboard && !$user->hasWorkspaceOverview(), fn ($query) => $query->where('reminders.user_id', $user->id))
            ->orderBy('reminders.remind_at')
            ->get(['reminders.id', 'reminders.group_id', 'reminders.subject_name', 'reminders.note', 'reminders.remind_at', 'reminders.user_id', 'reminders.created_by', 'reminders.client_id', 'users.name as employee', 'clients.name as client']);

        if ($reminders->isEmpty()) return $reminders;

        $clients = Client::whereIn('id', $reminders->pluck('client_id')->unique())->get()->keyBy('id');
        // Older reminders saved with a typed title that matches a client show that client's logo.
        $typed = $reminders->whereNull('client_id')->pluck('subject_name')->filter()->unique();
        $named = $typed->isEmpty() ? collect() : $user->workspaceClients()->get()->keyBy(fn ($client) => self::nameKey($client->name));

        $groups = $reminders->pluck('group_id')->filter()->unique();
        $members = $groups->isEmpty() ? collect() : DB::table('calendar_reminders')->whereIn('group_id', $groups)->get(['id', 'group_id', 'user_id']);
        $employees = User::whereIn('id', $members->pluck('user_id')->merge($reminders->pluck('user_id'))->unique())->get()->keyBy('id');
        return $reminders->groupBy(fn ($row) => $row->group_id ?: 'legacy-'.$row->id)->map(function ($rows) use ($clients, $named, $employees, $members, $user) {
            $row = $rows->firstWhere('user_id', $user->id) ?? $rows->first();
            $assigned = $row->group_id ? $members->where('group_id', $row->group_id) : collect([$row]);
            $row->employees = $assigned->map(fn ($item) => ['id' => $item->user_id, 'name' => $employees->get($item->user_id)?->name ?? 'Employee', 'avatar' => $employees->get($item->user_id)?->avatar_url])->values();
            $row->can_complete = !$user->isClient() && ($row->user_id == $user->id || $row->created_by == $user->id || $user->isSuperAdmin());
            $row->can_edit = $row->created_by == $user->id || $user->isSuperAdmin();
            unset($row->created_by);
            $row->employee = $row->employees->pluck('name')->implode(', ');
            $row->client = $row->client ?: $row->subject_name;
            $client = $clients->get($row->client_id) ?? ($row->client_id ? null : $named->get(self::nameKey((string) $row->subject_name)));
            $row->client_logo = $client?->main_logo_url;
            $row->client_primary_color = $client?->print_primary_color;
            $row->employee_avatar = $employees->get($row->user_id)?->avatar_url;
            return $row;
        })->values();
    }

    private static function nameKey(string $name): string
    {
        return mb_strtolower(preg_replace('/\s+/u', ' ', trim($name)));
    }

    private static function clientNamed(string $name, $clients): ?Client
    {
        $key = self::nameKey($name);
        return $key === '' ? null : $clients->first(fn ($client) => self::nameKey($client->name) === $key);
    }
}
