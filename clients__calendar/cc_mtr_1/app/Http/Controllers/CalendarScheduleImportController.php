<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class CalendarScheduleImportController extends Controller
{
    public function store(Request $request)
    {
        abort_unless($request->user()?->isSuperAdmin(), 403);

        $validator = Validator::make($request->all(), [
            'import_id' => ['required', 'uuid', 'unique:calendar_schedule_imports,id'],
            'source_filename' => ['required', 'string', 'max:255'],
            'target_month' => ['required', 'date_format:Y-m'],
            'tasks' => ['required', 'array', 'min:1', 'max:200'],
            'tasks.*.user_id' => ['required', 'integer', 'exists:users,id'],
            'tasks.*.client_id' => ['required', 'integer', 'exists:clients,id'],
            'tasks.*.work_type_id' => ['required', 'integer', 'exists:work_types,id'],
            'tasks.*.scheduled_date' => ['required', 'date_format:Y-m-d'],
        ]);

        $validator->after(function ($validator) use ($request) {
            $targetMonth = $request->input('target_month');

            if (! is_string($targetMonth) || ! preg_match('/^\d{4}-\d{2}$/', $targetMonth)) {
                return;
            }

            foreach ($request->input('tasks', []) as $index => $task) {
                if (! is_array($task) || ! is_string($task['scheduled_date'] ?? null)) {
                    continue;
                }

                if (! str_starts_with($task['scheduled_date'], $targetMonth.'-')) {
                    $validator->errors()->add("tasks.{$index}.scheduled_date", 'Every imported task must be in the selected target month.');
                }
            }
        });

        $validated = $validator->validate();
        $userIds = collect($validated['tasks'])->pluck('user_id')->unique()->values();
        if ($userIds->count() !== 2) {
            throw ValidationException::withMessages([
                'tasks' => 'Choose two different active employees for the two PDF columns.',
            ]);
        }

        $users = User::query()
            ->whereIn('id', $userIds)
            ->where('is_active', true)
            ->whereDoesntHave('roles', fn ($query) => $query->where('slug', 'client'))
            ->get(['id', 'name'])
            ->keyBy('id');

        if ($users->count() !== $userIds->count()) {
            throw ValidationException::withMessages([
                'tasks' => 'Only active staff accounts can receive imported tasks.',
            ]);
        }

        $clientIds = collect($validated['tasks'])->pluck('client_id')->unique()->values();
        $activeClientCount = Client::query()->where('is_active', true)->whereIn('id', $clientIds)->count();
        if ($activeClientCount !== $clientIds->count()) {
            throw ValidationException::withMessages([
                'tasks' => 'All imported clients must be active calendar clients.',
            ]);
        }

        $postWorkType = WorkType::query()->where('slug', 'post')->where('is_active', true)->first();
        if (! $postWorkType) {
            throw ValidationException::withMessages([
                'tasks' => 'The active Design work type could not be found.',
            ]);
        }

        foreach ($validated['tasks'] as $index => $task) {
            if ((int) $task['work_type_id'] !== $postWorkType->id) {
                throw ValidationException::withMessages([
                    "tasks.{$index}.work_type_id" => 'Schedule PDF imports can only create Design tasks.',
                ]);
            }
        }

        $monthStart = Carbon::createFromFormat('!Y-m', $validated['target_month'])->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('!Y-m', $validated['target_month'])->endOfMonth()->toDateString();

        $result = DB::transaction(function () use ($validated, $request, $userIds, $clientIds, $postWorkType, $monthStart, $monthEnd) {
            DB::table('calendar_schedule_imports')->insert([
                'id' => $validated['import_id'],
                'created_by' => $request->user()->id,
                'source_filename' => $validated['source_filename'],
                'target_month' => $validated['target_month'],
                'created_count' => 0,
                'skipped_count' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $existingKeys = Task::query()
                ->whereIn('user_id', $userIds)
                ->whereIn('client_id', $clientIds)
                ->where('work_type_id', $postWorkType->id)
                ->whereBetween('scheduled_date', [$monthStart, $monthEnd])
                ->get(['user_id', 'client_id', 'work_type_id', 'scheduled_date'])
                ->mapWithKeys(fn (Task $task) => [$this->taskKey(
                    $task->user_id,
                    $task->client_id,
                    $task->work_type_id,
                    $task->scheduled_date->format('Y-m-d')
                ) => true])
                ->all();

            $created = 0;
            $skipped = 0;

            foreach ($validated['tasks'] as $task) {
                $key = $this->taskKey($task['user_id'], $task['client_id'], $postWorkType->id, $task['scheduled_date']);

                if (isset($existingKeys[$key])) {
                    $skipped++;

                    continue;
                }

                Task::create([
                    'user_id' => $task['user_id'],
                    'client_id' => $task['client_id'],
                    'work_type_id' => $postWorkType->id,
                    'scheduled_date' => $task['scheduled_date'],
                    'status' => 'pending',
                    'prepare_status' => 'pending',
                    'production_status' => 'pending',
                    'cgi_status' => 'pending',
                    'created_by' => $request->user()->id,
                    'schedule_import_id' => $validated['import_id'],
                ]);

                $existingKeys[$key] = true;
                $created++;
            }

            DB::table('calendar_schedule_imports')
                ->where('id', $validated['import_id'])
                ->update([
                    'created_count' => $created,
                    'skipped_count' => $skipped,
                    'updated_at' => now(),
                ]);

            return compact('created', 'skipped');
        });

        return back()->with(
            'success',
            "Added {$result['created']} schedule tasks; skipped {$result['skipped']} existing duplicates."
        );
    }

    public function destroy(Request $request, string $importId)
    {
        abort_unless($request->user()?->isSuperAdmin(), 403);

        $result = DB::transaction(function () use ($importId) {
            $import = DB::table('calendar_schedule_imports')
                ->where('id', $importId)
                ->lockForUpdate()
                ->first();

            abort_unless($import, 404);

            if ($import->removed_at) {
                return ['removed' => 0, 'already_removed' => true];
            }

            $removed = Task::query()
                ->where('schedule_import_id', $importId)
                ->delete();

            DB::table('calendar_schedule_imports')
                ->where('id', $importId)
                ->update([
                    'removed_count' => $removed,
                    'removed_at' => now(),
                    'updated_at' => now(),
                ]);

            return ['removed' => $removed, 'already_removed' => false];
        });

        $message = $result['already_removed']
            ? 'Tasks from this PDF import have already been removed.'
            : "Removed {$result['removed']} tasks from this PDF import.";

        return back()->with('success', $message);
    }

    private function taskKey(int|string $userId, int|string $clientId, int|string $workTypeId, string $date): string
    {
        return implode(':', [$userId, $clientId, $workTypeId, $date]);
    }
}
