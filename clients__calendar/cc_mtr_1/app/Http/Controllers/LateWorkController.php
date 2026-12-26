<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/** Unfinished tasks in one list: mark many done, or give them to someone else. Nobody is notified. */
class LateWorkController extends Controller
{
    private const DATES = ['scheduled_date', 'production_date', 'prepare_date', 'cgi_date'];

    public function index(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $today = today()->toDateString();

        return Inertia::render('Reports/LateWork', [
            'tasks' => self::unfinished()->with(['client:id,name,main_logo_path', 'workType:id,name,slug,color', 'user:id,name,avatar'])->get()
                ->map(function (Task $task) use ($today) {
                    $due = self::due($task);
                    $people = $task->assignees->push($task->user)->filter()->unique('id')->values();
                    return [
                        'id' => $task->id, 'due' => $due, 'late' => $due !== null && $due < $today,
                        'client' => $task->client ? ['id' => $task->client->id, 'name' => $task->client->name, 'image' => $task->client->main_logo_url] : null,
                        'name' => $task->client?->name ?? $task->external_name ?? 'Internal task',
                        'type' => $task->workType?->name, 'color' => $task->workType?->color,
                        'notes' => mb_substr((string) $task->notes, 0, 140),
                        'people' => $people->map(fn ($person) => ['id' => $person->id, 'name' => $person->name, 'image' => $person->avatar_url]),
                    ];
                })->sortBy([['due', 'asc'], ['name', 'asc'], ['id', 'asc']])->values(),
            'employees' => self::staff()->orderBy('name')->get(['id', 'name', 'avatar'])
                ->map(fn ($person) => ['id' => $person->id, 'name' => $person->name, 'image' => $person->avatar_url]),
        ]);
    }

    public function complete(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $ids = $this->ids($request);

        $count = DB::transaction(function () use ($ids) {
            $tasks = self::unfinished()->whereKey($ids)->lockForUpdate()->get();
            foreach ($tasks as $task) {
                match ($task->getTaskMode()) {
                    'prepare' => $task->markPrepared(),
                    'production' => $task->markProduced(),
                    'cgi' => $task->markCgied(),
                    'both' => $task->update([
                        'prepare_status' => 'completed', 'prepared_at' => $task->isPrepared() ? $task->prepared_at : now(),
                        'status' => 'completed', 'completed_at' => $task->isCompleted() ? $task->completed_at : now(),
                    ]),
                    default => $task->markCompleted(),
                };
            }
            return $tasks->count();
        });

        return back()->with('success', $count.($count === 1 ? ' task' : ' tasks').' marked done.');
    }

    public function handover(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $ids = $this->ids($request);
        $data = $request->validate([
            'to' => ['required', 'integer', 'different:from'],
            // Whose place is taken. Without it, the new person replaces the owner of each task.
            'from' => ['nullable', 'integer', Rule::exists('users', 'id')],
        ]);
        $to = self::staff()->find($data['to']);
        if (!$to) throw ValidationException::withMessages(['to' => 'Choose an active team member.']);

        $count = DB::transaction(function () use ($ids, $data, $to) {
            $moved = 0;
            foreach (self::unfinished()->whereKey($ids)->lockForUpdate()->get() as $task) {
                $from = (int) ($data['from'] ?? $task->user_id);
                if ($from === $to->id || !$task->isAssignedTo($from)) continue;
                if ((int) $task->user_id === $from) $task->update(['user_id' => $to->id]);
                // Others who share the task stay on it.
                if ($task->assignees->contains('id', $from)) {
                    $task->assignees()->detach($from);
                    $task->assignees()->syncWithoutDetaching([$to->id]);
                }
                $moved++;
            }
            return $moved;
        });

        return back()->with('success', $count.($count === 1 ? ' task' : ' tasks').' given to '.$to->name.'.');
    }

    public static function lateCount(): int
    {
        $query = self::unfinished()->where(function ($dates) {
            foreach (self::DATES as $column) $dates->orWhereNotNull($column);
        });
        foreach (self::DATES as $column) {
            $query->where(fn ($date) => $date->whereNull($column)->orWhereDate($column, '<', today()));
        }
        return $query->count();
    }

    /** The same rules as Task::isEffectivelyCompleted(), for the database. */
    private static function unfinished(): Builder
    {
        $open = fn (string $column) => "COALESCE($column, 'pending') <> 'completed'";
        return Task::query()->whereRaw('CASE
            WHEN cgi_date IS NOT NULL THEN '.$open('cgi_status').'
            WHEN production_date IS NOT NULL THEN '.$open('production_status').'
            WHEN prepare_date IS NOT NULL AND scheduled_date IS NOT NULL THEN ('.$open('prepare_status').' OR '.$open('status').')
            WHEN prepare_date IS NOT NULL THEN '.$open('prepare_status').'
            ELSE '.$open('status').' END');
    }

    private static function staff(): Builder
    {
        return User::where('is_active', true)->whereDoesntHave('roles', fn ($roles) => $roles->where('slug', 'client'));
    }

    /** A task is late once its last date has passed. */
    private static function due(Task $task): ?string
    {
        return collect(self::DATES)->map(fn ($column) => $task->$column?->toDateString())->filter()->max();
    }

    private function ids(Request $request): array
    {
        return $request->validate(['tasks' => ['required', 'array', 'max:1000'], 'tasks.*' => ['integer', 'distinct']])['tasks'];
    }
}
