<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\Setting;
use App\Models\User;
use App\Support\StoryAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Super admin only. Every method starts with the check, whatever the menu shows. */
class StorySettingsController extends Controller
{
    private function admin(Request $request): void
    {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
    }

    public function show(Request $request)
    {
        $this->admin($request);
        return response()->json([
            'general' => StoryAccess::general(), 'base' => StoryAccess::BASE,
            'rules' => DB::table('story_rules')->orderBy('position')->orderBy('id')->get()
                ->map(fn ($rule) => ['scope' => $rule->scope, 'subject_id' => (int) $rule->subject_id, 'permissions' => (object) json_decode($rule->permissions, true)]),
            'roles' => Role::orderBy('name')->get(['id', 'name', 'slug']),
            'users' => User::with('roles:id,slug')->where('is_active', true)->orderBy('name')->get()
                ->map(fn ($user) => ['id' => $user->id, 'name' => $user->name, 'avatar' => $user->avatar_url, 'client' => $user->roles->contains('slug', 'client')]),
        ])->header('Cache-Control', 'no-store, private');
    }

    public function general(Request $request)
    {
        $this->admin($request);
        $color = 'regex:/^#[0-9a-f]{6}$/i';
        $data = $request->validate([
            'enabled' => 'required|boolean', 'photo_seconds' => 'required|integer|between:2,30', 'max_hours' => 'required|integer|between:1,720',
            'hours' => 'required|array|min:1|max:8', 'hours.*' => 'integer|between:1,720|distinct',
            'ring_new' => 'required|array|size:2', 'ring_new.*' => $color, 'ring_clients' => 'required|array|size:2', 'ring_clients.*' => $color, 'ring_seen' => ['required', $color],
            'emojis' => 'required|array|min:1|max:8', 'emojis.*' => 'string|max:16|distinct', 'clients_see_clients' => 'required|boolean',
        ]);
        foreach (['enabled', 'clients_see_clients'] as $key) $data[$key] = (bool) $data[$key];
        foreach (['photo_seconds', 'max_hours'] as $key) $data[$key] = (int) $data[$key];
        $data['hours'] = array_map('intval', $data['hours']);
        abort_if(max($data['hours']) > $data['max_hours'], 422, 'A ready-made time is longer than the longest time.');
        Setting::set('stories.settings', json_encode($data, JSON_UNESCAPED_UNICODE), 'json');
        return $this->show($request);
    }

    /** Saves one rule. An empty rule for a role or person is removed: they then follow the next level. */
    public function rule(Request $request)
    {
        $this->admin($request);
        $data = $request->validate(['scope' => ['required', Rule::in(['team', 'clients', 'role', 'user'])], 'subject_id' => 'required|integer|min:0', 'remove' => 'sometimes|boolean', 'permissions' => 'present|array']);
        $subject = in_array($data['scope'], ['role', 'user']) ? (int) $data['subject_id'] : 0;
        if ($data['scope'] === 'role') abort_unless(Role::whereKey($subject)->exists(), 422, 'Choose a role.');
        if ($data['scope'] === 'user') abort_unless(User::whereKey($subject)->exists(), 422, 'Choose a person.');
        $key = ['scope' => $data['scope'], 'subject_id' => $subject];
        if (!empty($data['remove'])) {
            DB::table('story_rules')->where($key)->delete();
            return $this->show($request);
        }
        $boolean = ['nullable', 'boolean'];
        $permissions = validator($data['permissions'], [
            'watch' => $boolean, 'post' => $boolean, 'photo' => $boolean, 'video' => $boolean, 'text' => $boolean,
            'custom_hours' => $boolean, 'react' => $boolean, 'reply' => $boolean, 'seen' => $boolean, 'manage' => $boolean,
            'watch_from' => 'nullable|array', 'watch_from.team' => 'boolean', 'watch_from.clients' => 'boolean',
            'watch_from.roles' => 'array|max:100', 'watch_from.roles.*' => 'integer', 'watch_from.users' => 'array|max:500', 'watch_from.users.*' => 'integer',
            'per_day' => 'nullable|integer|between:1,200', 'video_seconds' => 'nullable|integer|between:3,300', 'video_mb' => 'nullable|integer|between:1,500',
            'share' => 'nullable|array|min:1', 'share.*' => [Rule::in(['team', 'clients', 'roles', 'users'])],
            'share_default' => 'nullable|array', 'share_default.*' => [Rule::in(['team', 'clients'])],
            'hours' => 'nullable|array|min:1|max:8', 'hours.*' => 'integer|between:1,720',
            'ring' => 'nullable|array|size:2', 'ring.*' => 'regex:/^#[0-9a-f]{6}$/i',
        ])->validate();
        $permissions = array_filter($permissions, fn ($value) => $value !== null);
        foreach ($permissions as $name => &$value) {
            if (is_bool(StoryAccess::BASE[$name])) $value = (bool) $value;
            elseif (is_int(StoryAccess::BASE[$name])) $value = (int) $value;
            elseif ($name === 'hours') $value = array_values(array_unique(array_map('intval', $value)));
            elseif ($name === 'watch_from') $value = ['team' => (bool) ($value['team'] ?? false), 'clients' => (bool) ($value['clients'] ?? false),
                'roles' => array_map('intval', $value['roles'] ?? []), 'users' => array_map('intval', $value['users'] ?? [])];
        }
        unset($value);
        $exists = DB::table('story_rules')->where($key)->exists();
        $values = ['permissions' => json_encode((object) $permissions), 'updated_at' => now()];
        if ($exists) DB::table('story_rules')->where($key)->update($values);
        else DB::table('story_rules')->insert($key + $values + ['created_at' => now(), 'position' => (int) DB::table('story_rules')->max('position') + 1]);
        return $this->show($request);
    }

    public function order(Request $request)
    {
        $this->admin($request);
        $data = $request->validate(['roles' => 'required|array', 'roles.*' => 'integer']);
        DB::transaction(function () use ($data) {
            foreach (array_values($data['roles']) as $index => $role) DB::table('story_rules')->where('scope', 'role')->where('subject_id', $role)->update(['position' => $index + 1]);
        });
        return $this->show($request);
    }

    /** Replaces every rule, so the result is exactly what the button says. */
    public function preset(Request $request)
    {
        $this->admin($request);
        $data = $request->validate(['preset' => ['required', Rule::in(array_keys(StoryAccess::PRESETS))]]);
        DB::transaction(function () use ($data) {
            DB::table('story_rules')->delete();
            foreach (StoryAccess::PRESETS[$data['preset']] as $scope => $permissions) {
                DB::table('story_rules')->insert(['scope' => $scope, 'subject_id' => 0, 'permissions' => json_encode($permissions), 'created_at' => now(), 'updated_at' => now()]);
            }
        });
        return $this->show($request);
    }

    public function check(Request $request, User $user)
    {
        $this->admin($request);
        return response()->json(StoryAccess::explain($user))->header('Cache-Control', 'no-store, private');
    }
}
