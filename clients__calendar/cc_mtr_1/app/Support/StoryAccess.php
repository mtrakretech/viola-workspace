<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\Story;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * The only place that decides who may do what with stories.
 * A value comes from the person's rule, then their roles (top of the list first), then the Team or Clients default.
 */
final class StoryAccess
{
    /** With no rules saved, only super admins have stories. */
    public const BASE = [
        'watch' => false,
        'watch_from' => ['team' => true, 'clients' => false, 'roles' => [], 'users' => []],
        'post' => false, 'photo' => true, 'video' => true, 'text' => true,
        'per_day' => 20, 'video_seconds' => 60, 'video_mb' => 100,
        'share' => ['team'], 'share_default' => ['team'],
        'hours' => [6, 24], 'custom_hours' => false,
        'react' => true, 'reply' => true, 'seen' => true, 'manage' => false,
        'ring' => null,
    ];

    /** How long a story stays in its owner's archive after it left Home. */
    public const ARCHIVE_DAYS = 7;

    public const GENERAL = [
        'enabled' => true, 'photo_seconds' => 6, 'hours' => [6, 24], 'max_hours' => 168,
        'ring_new' => ['#f6d365', '#fb4b55'], 'ring_clients' => ['#34d399', '#38bdf8'],
        'emojis' => ['❤️', '🔥', '👏', '😂', '😮'], 'clients_see_clients' => false,
    ];

    public const PRESETS = [
        'admin' => [],
        'team' => ['team' => ['watch' => true, 'post' => true]],
        'team-clients' => [
            'team' => ['watch' => true, 'post' => true, 'share' => ['team', 'clients', 'roles', 'users']],
            'clients' => ['watch' => true, 'post' => false],
        ],
        'everyone' => [
            'team' => ['watch' => true, 'post' => true, 'share' => ['team', 'clients', 'roles', 'users'], 'watch_from' => ['team' => true, 'clients' => true, 'roles' => [], 'users' => []]],
            'clients' => ['watch' => true, 'post' => true],
        ],
    ];

    public static function general(): array
    {
        $saved = json_decode((string) Setting::get('stories.settings', ''), true);
        return array_merge(self::GENERAL, is_array($saved) ? array_intersect_key($saved, self::GENERAL) : []);
    }

    /** @return array{values: array, sources: array} */
    public static function explain(User $user): array
    {
        $admin = $user->isSuperAdmin();
        $default = !$admin && $user->isClient() ? 'clients' : 'team';
        $roles = $user->roles()->get(['roles.id', 'roles.name'])->keyBy('id');
        $rules = DB::table('story_rules')->where(fn ($q) => $q
            ->where(fn ($q) => $q->where('scope', 'user')->where('subject_id', $user->id))
            ->orWhere(fn ($q) => $q->where('scope', 'role')->whereIn('subject_id', $roles->keys()))
            ->orWhere('scope', $default))->orderBy('position')->orderBy('id')->get()
            ->sortBy(fn ($rule) => ['user' => 0, 'role' => 1][$rule->scope] ?? 2)->values();
        $values = self::BASE;
        $sources = array_fill_keys(array_keys(self::BASE), 'Built-in');
        $done = [];
        foreach ($rules as $rule) {
            $label = match ($rule->scope) {
                'user' => 'Personal rule', 'role' => 'Role: '.$roles[$rule->subject_id]->name,
                'clients' => 'Clients default', default => 'Team default',
            };
            foreach (json_decode($rule->permissions, true) ?: [] as $key => $value) {
                if ($value === null || isset($done[$key]) || !array_key_exists($key, self::BASE)) continue;
                $values[$key] = $value; $sources[$key] = $label; $done[$key] = true;
            }
        }
        // Super admins can always use every part; only limits and colours follow the rules.
        if ($admin) {
            $all = ['watch' => true, 'post' => true, 'photo' => true, 'video' => true, 'text' => true, 'react' => true, 'reply' => true,
                'seen' => true, 'manage' => true, 'custom_hours' => true, 'share' => ['team', 'clients', 'roles', 'users'],
                'watch_from' => ['team' => true, 'clients' => true, 'roles' => [], 'users' => []]];
            foreach ($all as $key => $value) { $values[$key] = $value; $sources[$key] = 'Super admin'; }
        }
        $general = self::general();
        if (!$general['enabled'] || !$user->is_active) $values['watch'] = $values['post'] = $values['manage'] = false;
        return ['values' => $values, 'sources' => $sources];
    }

    public static function for(User $user): array
    {
        return self::explain($user)['values'];
    }

    /** The author must have their roles loaded when this runs in a loop. */
    public static function canSee(User $viewer, array $can, array $general, Story $story): bool
    {
        if (!$general['enabled'] || !$viewer->is_active ) return false;
        // The owner keeps an expired story in the archive for a week.
        if ($story->user_id === $viewer->id) return ($can['watch'] || $can['post']) && $story->expires_at->gt(now()->subDays(self::ARCHIVE_DAYS));
        if ($story->expires_at->isPast()) return false;
        $author = $story->user;
        if (!$author || !$author->is_active || $story->status !== 'ready') return false;
        if ($viewer->isSuperAdmin()) return true;
        if (!$can['watch'] || $story->hidden) return false;

        $client = $viewer->isClient();
        // A mention opens this one story to that team member, whoever it was shared with.
        if (!$client && $story->mentioned->contains('id', $viewer->id)) return true;
        $authorRoles = $author->roles;
        $authorIsClient = $authorRoles->contains('slug', 'client');
        if ($client && $authorIsClient && !$general['clients_see_clients']) return false;

        $from = $can['watch_from'] + self::BASE['watch_from'];
        // Between clients, the general switch above is the whole decision.
        $allowedAuthor = ($client && $authorIsClient) || ($authorIsClient ? $from['clients'] : $from['team'])
            || in_array($author->id, $from['users']) || $authorRoles->pluck('id')->intersect($from['roles'])->isNotEmpty();
        if (!$allowedAuthor) return false;

        $to = $story->audience + ['team' => false, 'clients' => false, 'roles' => [], 'users' => []];
        if ($client ? $to['clients'] : $to['team']) return true;
        if (in_array($viewer->id, $to['users'])) return true;
        // A role never opens a story to a client: only "clients" or the client's own name does.
        return !$client && $viewer->roles->pluck('id')->intersect($to['roles'])->isNotEmpty();
    }

    /** Keeps only the audience this person may share with. Null when nothing is left. */
    public static function audience(array $can, array $wanted): ?array
    {
        $share = $can['share'];
        $audience = ['team' => !empty($wanted['team']) && in_array('team', $share), 'clients' => !empty($wanted['clients']) && in_array('clients', $share), 'roles' => [], 'users' => []];
        if (in_array('roles', $share) && !empty($wanted['roles'])) {
            $audience['roles'] = DB::table('roles')->where('slug', '!=', 'client')->whereIn('id', $wanted['roles'])->pluck('id')->all();
        }
        if (in_array('users', $share) && !empty($wanted['users'])) {
            $users = User::with('roles')->where('is_active', true)->whereIn('id', $wanted['users'])->get();
            if (!in_array('clients', $share)) $users = $users->reject(fn ($user) => $user->roles->contains('slug', 'client'));
            $audience['users'] = $users->pluck('id')->values()->all();
        }
        return $audience['team'] || $audience['clients'] || $audience['roles'] || $audience['users'] ? $audience : null;
    }

    /** Null when this person has no stories at all: Home then shows nothing. */
    public static function feed(User $user): ?array
    {
        $can = self::for($user);
        if (!$can['watch'] && !$can['post']) return null;
        $general = self::general();
        $user->loadMissing('roles');
        $stories = Story::live()->with(['user.roles', 'mentioned:id'])->orderBy('created_at')->orderBy('id')->get()
            ->filter(fn (Story $story) => self::canSee($user, $can, $general, $story));
        $facts = self::facts($user, $can, $stories);
        $rings = self::rings($stories->pluck('user')->unique('id'));

        $people = $stories->groupBy('user_id')->map(function ($items) use ($user, $can, $facts, $rings) {
            $author = $items->first()->user;
            $isMine = $author->id === $user->id;
            return [
                'id' => $author->id, 'name' => $author->name, 'avatar' => $author->avatar_url, 'mine' => $isMine, 'ring' => $rings[$author->id] ?? null,
                'latest' => $items->last()->created_at->toIso8601String(),
                'stories' => $items->map(fn (Story $story) => self::item($story, $user, $can, $facts))->values()->all(),
            ];
        })->sort(function ($a, $b) {
            $rank = fn ($person) => $person['mine'] ? 0 : (collect($person['stories'])->contains('seen', false) ? 1 : 2);
            return [$rank($a), $b['latest']] <=> [$rank($b), $a['latest']];
        })->values()->all();

        return self::about($user, $can, $general) + ['people' => $people];
    }

    /** The person themself, what they may do, and the general settings. */
    private static function about(User $user, array $can, array $general): array
    {
        $hours = array_values(array_unique(array_map('intval', $can['hours'])));
        sort($hours);
        return [
            'me' => ['id' => $user->id, 'name' => $user->name, 'avatar' => $user->avatar_url],
            'can' => ['post' => $can['post'], 'photo' => $can['photo'], 'video' => $can['video'], 'text' => $can['text'], 'react' => $can['react'], 'reply' => $can['reply'],
                'video_seconds' => $can['video_seconds'], 'video_mb' => $can['video_mb'], 'share' => $can['share'], 'share_default' => $can['share_default'],
                'hours' => $hours, 'custom_hours' => $can['custom_hours']],
            'settings' => ['photo_seconds' => $general['photo_seconds'], 'max_hours' => $general['max_hours'], 'emojis' => $general['emojis'],
                'ring_new' => $general['ring_new'], 'ring_clients' => $general['ring_clients']],
        ];
    }

    /** Views, replies and answers for a list of stories, with a few queries for all of them. */
    private static function facts(User $user, array $can, $stories): array
    {
        $ids = $stories->pluck('id');
        $views = $ids->isEmpty() ? collect() : DB::table('story_views')->where('user_id', $user->id)->whereIn('story_id', $ids)->get()->keyBy('story_id');
        // Who watched is private to the person who posted, as on Instagram: not even super admins see it.
        $mine = $stories->where('user_id', $user->id)->pluck('id');
        $seen = $mine->isEmpty() || !$can['seen'] ? collect() : DB::table('story_views')->whereIn('story_id', $mine)->where('user_id', '!=', $user->id)->groupBy('story_id')->selectRaw('story_id, count(*) as total')->pluck('total', 'story_id');
        $replies = $mine->isEmpty() ? collect() : DB::table('story_replies')->whereIn('story_id', $mine)->groupBy('story_id')
            ->selectRaw('story_id, count(*) as total, sum(case when read_at is null then 1 else 0 end) as unread')->get()->keyBy('story_id');
        $answers = $ids->isEmpty() ? collect() : DB::table('story_answers')->where('user_id', $user->id)->whereIn('story_id', $ids)->get()->groupBy('story_id');
        return compact('views', 'seen', 'replies', 'answers');
    }

    private static function item(Story $story, User $user, array $can, array $facts): array
    {
        ['views' => $views, 'seen' => $seen, 'replies' => $replies, 'answers' => $answers] = $facts;
        $isMine = $story->user_id === $user->id;
        $manage = $isMine || $can['manage'];
        $view = $views->get($story->id);
        $version = $story->updated_at?->timestamp;
        return [
            'id' => $story->id, 'kind' => $story->kind, 'status' => $story->status, 'caption' => $story->caption, 'background' => $story->background,
            'media' => $story->media && $story->status === 'ready' ? "stories/{$story->id}/media" : null,
            'poster' => $story->poster ? "stories/{$story->id}/poster?v={$version}" : null,
            'audio' => $story->audio && $story->status === 'ready' ? "stories/{$story->id}/audio" : null, 'extras' => $story->extras,
            'mentions_me' => !$isMine && $can['post'] && $story->mentioned->contains('id', $user->id),
            'answers' => (object) ($answers->get($story->id)?->mapWithKeys(fn ($row) => [$row->sticker => $row->choice === null ? true : (int) $row->choice])->all() ?? []),
            'duration_ms' => $story->duration_ms, 'created_at' => $story->created_at->toIso8601String(), 'expires_at' => $story->expires_at->toIso8601String(),
            'seen' => $view !== null, 'emoji' => $view->emoji ?? null, 'clients' => self::reachesClients($story),
            'can_manage' => $manage, 'can_see_viewers' => $isMine && $can['seen'],
        ] + ($manage ? ['audience' => $story->audience, 'hidden' => $story->hidden] : [])
          + ($isMine && $can['seen'] ? ['views' => (int) ($seen[$story->id] ?? 0)] : [])
          + ($isMine ? ['replies' => (int) ($replies[$story->id]->total ?? 0), 'unread' => (int) ($replies[$story->id]->unread ?? 0)] : []);
    }

    /** This person's own stories that expired in the last week, newest first: one page before a story, or one month (2026-12). */
    public static function archive(User $user, ?int $before, ?string $month): array
    {
        $can = self::for($user);
        abort_unless($can['watch'] || $can['post'], 403, 'Stories are not open for you.');
        $size = $month ? 500 : 60;
        $query = Story::where('user_id', $user->id)->where('status', 'ready')->where('expires_at', '<=', now())->where('expires_at', '>', now()->subDays(self::ARCHIVE_DAYS))->with('mentioned:id')->orderByDesc('created_at')->orderByDesc('id');
        if ($month) {
            $first = \Carbon\Carbon::createFromFormat('!Y-m', $month);
            $query->where('created_at', '>=', $first)->where('created_at', '<', $first->copy()->addMonth());
        } elseif ($before) {
            $time = Story::where('user_id', $user->id)->whereKey($before)->value('created_at') ?? now();
            $query->where(fn ($older) => $older->where('created_at', '<', $time)->orWhere(fn ($same) => $same->where('created_at', $time)->where('id', '<', $before)));
        }
        $stories = $query->limit($size + 1)->get();
        $page = $stories->take($size)->values();
        $facts = self::facts($user, $can, $page);
        return ['feed' => self::about($user, $can, self::general()) + ['people' => []], 'more' => $stories->count() > $size,
            'stories' => $page->map(fn (Story $story) => self::item($story, $user, $can, $facts))->all()];
    }

    private static function reachesClients(Story $story): bool
    {
        return !empty($story->audience['clients']);
    }

    /** Ring colours for many people with one query. */
    private static function rings($authors): array
    {
        if ($authors->isEmpty()) return [];
        $rules = DB::table('story_rules')->orderBy('position')->orderBy('id')->get()->map(function ($rule) {
            $rule->ring = json_decode($rule->permissions, true)['ring'] ?? null;
            return $rule;
        })->whereNotNull('ring');
        $rings = [];
        foreach ($authors as $author) {
            $default = $author->roles->contains('slug', 'client') ? 'clients' : 'team';
            $rings[$author->id] = ($rules->first(fn ($rule) => $rule->scope === 'user' && (int) $rule->subject_id === $author->id)
                ?? $rules->first(fn ($rule) => $rule->scope === 'role' && $author->roles->contains('id', $rule->subject_id))
                ?? $rules->firstWhere('scope', $default))?->ring;
        }
        return $rings;
    }
}
