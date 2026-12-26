<?php

namespace App\Support;

use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Finished tasks of a deleted person move to someone else (see UserRemoval), but
 * reports keep counting them under the name of who did them. One settings row per
 * deleted person holds that name and the task numbers; pages never receive it.
 */
class FormerOwners
{
    public const KEY = 'former_owner.';

    public static function remember(User $user): void
    {
        // Work taken over from someone deleted earlier stays under that first name.
        $known = self::names();
        $tasks = Task::withoutGlobalScopes()->where('user_id', $user->id)->get()
            ->filter(fn (Task $task) => $task->isEffectivelyCompleted() && !isset($known[$task->id]))->pluck('id')->values();
        if ($tasks->isEmpty()) return;

        DB::table('settings')->updateOrInsert(['key' => self::KEY.$user->id], [
            'value' => json_encode(['name' => $user->name, 'tasks' => $tasks], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            'type' => 'json', 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    /** @return array<int, array{key: string, name: string}> by task id */
    public static function names(): array
    {
        $names = [];
        foreach (DB::table('settings')->where('key', 'like', self::KEY.'%')->pluck('value', 'key') as $key => $value) {
            if (!str_starts_with($key, self::KEY)) continue;
            $person = json_decode((string) $value, true);
            foreach ($person['tasks'] ?? [] as $task) $names[(int) $task] = ['key' => $key, 'name' => $person['name']];
        }

        return $names;
    }
}
