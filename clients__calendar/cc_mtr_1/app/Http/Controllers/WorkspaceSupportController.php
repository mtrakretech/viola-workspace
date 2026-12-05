<?php

namespace App\Http\Controllers;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WorkspaceSupportController extends Controller
{
    private const TOPICS = [
        'post' => ['designer'],
        'video' => ['production-team'],
        'sponsor' => ['it'],
        'content' => ['content-writer'],
        'other' => [],
        'direct' => [],
    ];

    private function manager(User $user): bool
    {
        return $user->is_active && !$user->isClient() && ($user->isSuperAdmin() || $user->hasRole('manager'));
    }

    private function managers(): array
    {
        return User::where('is_active', true)->whereHas('roles', fn ($roles) => $roles->whereIn('slug', ['manager', 'super-admin']))
            ->whereDoesntHave('roles', fn ($roles) => $roles->where('slug', 'client'))->pluck('id')->all();
    }

    private function assigned(array $roles, array $users, bool $includeClients = false): array
    {
        if (!$roles && !$users) return [];
        return User::where('is_active', true)
            ->where(function ($query) use ($roles, $users, $includeClients) {
                $query->whereIn('id', $users)->orWhereHas('roles', fn ($role) => $role->whereIn('slug', $includeClients ? $roles : array_diff($roles, ['client'])));
            })
            ->when(!$includeClients, fn ($query) => $query->whereDoesntHave('roles', fn ($role) => $role->where('slug', 'client')))
            ->limit(501)->pluck('id')->all();
    }

    private function visible(User $user)
    {
        abort_unless($user->is_active, 403);
        return DB::table('workspace_support_threads')->when(!$this->manager($user), function ($query) use ($user) {
            $query->where(function ($scope) use ($user) {
                $scope->where('created_by', $user->id)->orWhereIn('id', DB::table('workspace_support_participants')->select('thread_id')->where('user_id', $user->id));
            });
        });
    }

    private function thread(User $user, string $id, bool $locked = false): object
    {
        $query = $this->visible($user)->where('id', $id);
        if ($locked) $query->lockForUpdate();
        return $query->firstOrFail();
    }

    public function index(Request $request)
    {
        $user = $request->user();
        $manager = $this->manager($user);
        return response()->json([
            'threads' => $this->visible($user)->latest('updated_at')->limit(100)->get(),
            'manager' => $manager,
            'phone' => config('services.workspace_support.phone'),
            'email' => config('services.workspace_support.email'),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function directory(Request $request)
    {
        abort_unless($this->manager($request->user()), 403);
        return response()->json([
            'roles' => Role::orderBy('name')->get(['slug', 'name']),
            'users' => User::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, string $id)
    {
        $thread = $this->thread($request->user(), $id);
        $messages = DB::table('workspace_support_messages as messages')
            ->join('users', 'users.id', '=', 'messages.user_id')->where('thread_id', $id)
            ->latest('messages.id')->limit(100)->get(['messages.id', 'users.name', 'messages.body', 'messages.created_at'])->reverse()->values();
        return response()->json(['thread' => $thread, 'messages' => $messages])->header('Cache-Control', 'private, no-store');
    }

    public function create(Request $request)
    {
        $user = $request->user();
        $data = $request->validate($this->assignmentRules() + [
            'topic' => 'required|in:post,video,sponsor,content,other,direct',
            'language' => 'required|in:ckb,ar,en',
            'body' => 'required|string|max:4000',
        ]);
        abort_unless($user->is_active, 403);
        $direct = $data['topic'] === 'direct';
        abort_unless($direct ? $this->manager($user) : $user->isClient(), 403);
        $recipients = $direct ? $this->assigned($data['roles'] ?? [], $data['users'] ?? [], true) : $this->managers();
        $recipients = array_values(array_diff($recipients, [$user->id]));
        abort_if(!$recipients || count($recipients) > 500, 422, 'Choose between 1 and 500 active recipients.');
        $id = (string) Str::uuid();
        DB::transaction(function () use ($id, $user, $data, $direct, $recipients) {
            DB::table('workspace_support_threads')->insert([
                'id' => $id, 'created_by' => $user->id, 'topic' => $data['topic'],
                'language' => $data['language'], 'approved' => $direct, 'created_at' => now(), 'updated_at' => now(),
            ]);
            if ($direct) $this->addParticipants($id, $recipients);
            $this->writeMessage($id, $user->id, $data['body']);
            $this->notify($id, $user->id, $recipients, $direct ? 'New Viola conversation' : 'Client support request');
        });
        return response()->json(['id' => $id], 201);
    }

    public function approve(Request $request, string $id)
    {
        $user = $request->user();
        abort_unless($this->manager($user), 403);
        $data = $request->validate($this->assignmentRules());
        DB::transaction(function () use ($id, $user, $data) {
            $thread = $this->thread($user, $id, true);
            if ($thread->approved) return;
            $recipients = $this->assigned($data['roles'] ?? self::TOPICS[$thread->topic], $data['users'] ?? []);
            abort_if(count($recipients) > 500, 422, 'Choose no more than 500 people.');
            $this->addParticipants($id, [...$recipients, $user->id]);
            DB::table('workspace_support_threads')->where('id', $id)->update(['approved' => true, 'updated_at' => now()]);
            $this->notify($id, $user->id, [...$recipients, $thread->created_by], 'Support request accepted');
        });
        return response()->json(['ok' => true]);
    }

    public function reply(Request $request, string $id)
    {
        $user = $request->user();
        $data = $request->validate(['body' => 'required|string|max:4000']);
        DB::transaction(function () use ($id, $user, $data) {
            $thread = $this->thread($user, $id, true);
            abort_unless($thread->approved, 403);
            $this->writeMessage($id, $user->id, $data['body']);
            DB::table('workspace_support_threads')->where('id', $id)->update(['updated_at' => now()]);
            $recipients = DB::table('workspace_support_participants')->where('thread_id', $id)->pluck('user_id')->all();
            $this->notify($id, $user->id, [...$recipients, $thread->created_by], 'New support reply');
        });
        return response()->json(['ok' => true]);
    }

    private function assignmentRules(): array
    {
        return ['roles' => 'sometimes|array|max:20', 'roles.*' => 'string|exists:roles,slug', 'users' => 'sometimes|array|max:100', 'users.*' => 'integer|exists:users,id'];
    }

    private function writeMessage(string $id, int $user, string $body): void
    {
        DB::table('workspace_support_messages')->insert(['thread_id' => $id, 'user_id' => $user, 'body' => trim($body), 'created_at' => now()]);
    }

    private function addParticipants(string $id, array $users): void
    {
        foreach (array_unique($users) as $user) {
            DB::table('workspace_support_participants')->insertOrIgnore(['thread_id' => $id, 'user_id' => $user]);
        }
    }

    private function notify(string $thread, int $sender, array $recipients, string $title): void
    {
        $recipients = User::where('is_active', true)->whereIn('id', array_diff($recipients, [$sender]))->pluck('id');
        if ($recipients->isEmpty()) return;
        $now = now();
        $id = DB::table('workspace_announcements')->insertGetId([
            'created_by' => $sender, 'request_id' => (string) Str::uuid(),
            'title' => $title, 'body' => 'Open Viola Workspace to view the conversation.',
            'action_url' => '/?support='.$thread, 'audience' => 'task-update', 'sound' => 'chime',
            'recipient_count' => $recipients->count(), 'created_at' => $now, 'updated_at' => $now,
        ]);
        DB::table('workspace_announcement_recipients')->insert($recipients->map(fn ($user) => [
            'announcement_id' => $id, 'user_id' => $user, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now,
        ])->all());
        if (DB::table('workspace_push_keys')->where('id', 1)->exists()) {
            foreach (DB::table('workspace_push_subscriptions')->whereIn('user_id', $recipients)->get(['id', 'user_id']) as $device) {
                DeliverWorkspaceWebPush::dispatch($device->id, $device->user_id, $id)->afterCommit();
            }
        }
    }
}
