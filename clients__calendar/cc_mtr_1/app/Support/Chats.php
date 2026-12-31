<?php

namespace App\Support;

use App\Jobs\DeliverChatPush;
use App\Models\Client;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Who is in which chat, and what each of them may see there. Nobody reads a chat without being in it, administrators included. */
final class Chats
{
    public const RULES = ['canSend' => true, 'canSendMedia' => true, 'canAdd' => false, 'canPin' => false, 'canChangeInfo' => false, 'seesHistory' => true, 'reactions' => 'all', 'pause' => 0];
    public const QUICK = ['👍', '❤️', '🙏', '🤣', '🔥', '👌', '😁'];
    public const PAGE = 60;
    /** The most messages in one answer when a phone goes to a message far above. */
    public const FAR = 600;
    /** For now everybody with one of these roles is in every client's group by themselves. An empty list ends that; who is in already stays until taken out. */
    public const IN_EVERY_CLIENT = ['viola-staff', 'manager'];

    // MARK: Who is where

    /** The team's chat and one group for each client are there by themselves, and the team's chat follows the accounts. */
    public static function prepare(): void
    {
        $clients = DB::table('clients')->where('is_active', true)->whereNotIn('id', DB::table('workspace_chats')->select('client_id')->whereNotNull('client_id'))->pluck('id');
        $team = DB::table('workspace_chats')->where('single', 'team')->value('id');
        $isClient = DB::table('user_role')->join('roles', 'roles.id', '=', 'user_role.role_id')->where('roles.slug', 'client')->select('user_role.user_id');
        $staff = DB::table('users')->where('is_active', true)->whereNotIn('id', $isClient)->pluck('id');
        $there = $team ? DB::table('workspace_chat_members')->where('chat_id', $team)->pluck('user_id') : collect();
        $new = $staff->diff($there);
        $missing = self::missing($staff);
        if ($team && $clients->isEmpty() && $new->isEmpty() && $missing->isEmpty()) return;
        $admins = DB::table('user_role')->join('roles', 'roles.id', '=', 'user_role.role_id')->where('roles.slug', 'super-admin')->whereIn('user_role.user_id', $staff)->distinct()->pluck('user_role.user_id');
        DB::transaction(function () use (&$team, $clients, $new, $admins, $staff) {
            if (!$team) {
                DB::table('workspace_chats')->insertOrIgnore(['id' => (string) Str::uuid(), 'kind' => 'team', 'single' => 'team', 'name' => 'Viola Team', 'created_at' => now(), 'updated_at' => now()]);
                $team = DB::table('workspace_chats')->where('single', 'team')->value('id');
            }
            foreach ($new as $id) self::enter($team, $id, $admins->contains($id) ? 'admin' : 'member', true);
            foreach ($clients as $client) {
                $id = (string) Str::uuid();
                // What the team wrote before a client came in is not for the client, until an administrator allows it.
                $made = DB::table('workspace_chats')->insertOrIgnore(['id' => $id, 'kind' => 'client', 'client_id' => $client, 'rules' => json_encode(['seesHistory' => false]), 'created_at' => now(), 'updated_at' => now()]);
                if ($made) foreach ($admins as $admin) self::enter($id, $admin, 'admin', true);
            }
            foreach (self::missing($staff) as $one) self::enter($one->chat, (int) $one->person, $admins->contains($one->person) ? 'admin' : 'member', true);
        });
    }

    /** Who belongs in a client's group by their role and is not there yet. @param Collection<int, int> $staff */
    private static function missing(Collection $staff): Collection
    {
        if (!self::IN_EVERY_CLIENT) return collect();
        $people = DB::table('user_role')->join('roles', 'roles.id', '=', 'user_role.role_id')->whereIn('roles.slug', self::IN_EVERY_CLIENT)->whereIn('user_role.user_id', $staff)->select('user_role.user_id as person')->distinct();
        return DB::table('workspace_chats as chats')->where('chats.kind', 'client')->crossJoinSub($people, 'people')
            ->whereNotExists(fn ($query) => $query->from('workspace_chat_members as there')->whereColumn('there.chat_id', 'chats.id')->whereColumn('there.user_id', 'people.person'))
            ->get(['chats.id as chat', 'people.person']);
    }

    /** They would be back at the next look, so nobody takes them out and they do not leave. */
    public static function staysIn(object $room, User $user): bool
    {
        return $room->kind === 'client' && !$user->isClient() && $user->roles()->whereIn('slug', self::IN_EVERY_CLIENT)->exists();
    }

    public static function enter(string $chat, int $user, string $standing, bool $seesHistory): bool
    {
        $last = (int) DB::table('workspace_chat_messages')->where('chat_id', $chat)->max('seq');
        return (bool) DB::table('workspace_chat_members')->insertOrIgnore(['chat_id' => $chat, 'user_id' => $user, 'standing' => $standing,
            'hidden_to' => $seesHistory ? 0 : $last, 'read_to' => $last, 'created_at' => now()]);
    }

    /** The chats this person is in. A client reaches only the group of their own company. */
    public static function mine(User $user): \Illuminate\Database\Query\Builder
    {
        return DB::table('workspace_chat_members as mine')->join('workspace_chats as chats', 'chats.id', '=', 'mine.chat_id')->where('mine.user_id', $user->id)
            ->when(!$user->is_active, fn ($query) => $query->whereRaw('1 = 0'))
            ->when($user->isClient(), fn ($query) => $query->where('chats.kind', 'client')->where('chats.client_id', $user->client_id ?? 0));
    }

    /** The chat with this person's place in it. The same answer for "gone" and "not yours", so ids tell nothing. */
    public static function room(User $user, string $id): object
    {
        $room = self::mine($user)->where('chats.id', $id)->first(['chats.*', 'mine.standing', 'mine.hidden_to', 'mine.read_to']);
        abort_unless($room, 404);
        $room->rules = self::rules($room);
        return $room;
    }

    public static function rules(object $chat): array
    {
        $saved = is_array($chat->rules) ? $chat->rules : (json_decode($chat->rules ?? '[]', true) ?: []);
        return array_intersect_key($saved, self::RULES) + self::RULES;
    }

    public static function may(object $room, string $right): bool
    {
        if ($room->standing !== 'member') return true;
        return match ($right) {
            'send' => $room->rules['canSend'], 'sendMedia' => $room->rules['canSend'] && $room->rules['canSendMedia'],
            'add' => $room->rules['canAdd'], 'pin' => $room->rules['canPin'], 'changeInfo' => $room->rules['canChangeInfo'], default => false,
        };
    }

    // MARK: What was written

    /** The new apps say so. They know messages whose file is still on its way; the others get those when they are ready. */
    public static function isNewApp(): bool { return request()->header('X-Viola-Files') === '2'; }

    public static function visible(object $room): \Illuminate\Database\Query\Builder
    {
        return DB::table('workspace_chat_messages')->where('chat_id', $room->id)->where('seq', '>', $room->hidden_to)->where('deleted', false)->when(!self::isNewApp(), fn ($query) => $query->whereNull('waiting'));
    }

    /** Takes messages away with everything that hangs on them. */
    public static function erase(string $chat, Collection $rows): void
    {
        $seqs = $rows->pluck('seq');
        $folders = DB::table('workspace_chat_files')->whereIn('message_seq', $seqs)->pluck('folder')->all();
        DB::transaction(function () use ($chat, $rows, $seqs) {
            foreach (['files', 'reactions', 'votes'] as $part) DB::table('workspace_chat_'.$part)->whereIn('message_seq', $seqs)->delete();
            // The empty place tells the phones to take it away. Nothing of what was written stays.
            foreach ($rows as $one) DB::table('workspace_chat_messages')->where('seq', $one->seq)->update(['deleted' => true, 'pinned' => false, 'body' => null, 'poll' => null, 'spot' => null, 'author' => null, 'forwarded_from' => null, 'waiting' => null, 'revision' => self::touch($chat)]);
        });
        ChatUploads::cancel($seqs);
        ChatFiles::forget($folders);
    }

    /** Tells the phones of the others, after everything is saved. */
    public static function ring(string $chat, int $from, int $seq, string $text): void
    {
        // Whoever is called by name hears it, also in a chat that was made silent.
        $called = str_contains($text, '@') ? self::called($text, self::names($chat)) : [];
        $people = DB::table('workspace_chat_members')->where('chat_id', $chat)->where('user_id', '<>', $from)->where(fn ($query) => $query->where('muted', false)->orWhereIn('user_id', $called))->pluck('read_to', 'user_id');
        // Who read on while the file was on its way has not seen it yet.
        foreach (DB::table('workspace_push_subscriptions')->whereIn('user_id', $people->keys())->get(['id', 'user_id']) as $device) DeliverChatPush::dispatch($device->id, $device->user_id, $seq, null, $people[$device->user_id] >= $seq)->afterCommit();
    }

    /** Raises the chat's revision. Call it inside a transaction: the chat's row stays locked, so no change is ever skipped. */
    public static function touch(string $chat): int
    {
        DB::table('workspace_chats')->where('id', $chat)->update(['revision' => DB::raw('revision + 1'), 'updated_at' => now()]);
        return (int) DB::table('workspace_chats')->where('id', $chat)->lockForUpdate()->value('revision');
    }

    public static function note(string $chat, string $text): void
    {
        DB::table('workspace_chat_messages')->insert(['id' => (string) Str::uuid(), 'chat_id' => $chat, 'note' => true, 'body' => $text, 'revision' => self::touch($chat), 'created_at' => now()]);
    }

    /**
     * Who is called by name in these words: "@Sara Ali" is Sara Ali and not Sara.
     * @param Collection<int, string> $names by the person's id
     * @return list<int>
     */
    public static function called(string $words, Collection $names): array
    {
        if (!str_contains($words, '@')) return [];
        $lower = $names->map(fn ($name) => mb_strtolower(trim((string) $name)))->filter(fn ($name) => $name !== '');
        $longest = $lower->unique()->sortByDesc(fn ($name) => mb_strlen($name))->map(fn ($name) => preg_quote($name, '/'))->implode('|');
        if ($longest === '' || !preg_match_all('/(?<![\p{L}\p{N}_.])@('.$longest.')(?![\p{L}\p{N}_])/u', mb_strtolower($words), $found)) return [];
        return $lower->filter(fn ($name) => in_array($name, $found[1], true))->keys()->map(intval(...))->values()->all();
    }

    /** The names of everybody in a chat, by id. */
    public static function names(string $chat): Collection
    {
        return DB::table('workspace_chat_members as mine')->join('users', 'users.id', '=', 'mine.user_id')->where('mine.chat_id', $chat)->pluck('users.name', 'users.id');
    }

    /** Messages with these words in all chats of this person, the newest first. @return list<array{chat: string, message: array<string, mixed>}> */
    public static function search(User $user, string $words, int $most = 50): array
    {
        $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $words).'%';
        $rows = self::mine($user)->join('workspace_chat_messages as messages', 'messages.chat_id', '=', 'chats.id')
            ->whereColumn('messages.seq', '>', 'mine.hidden_to')->where('messages.deleted', false)->where('messages.note', false)->when(!self::isNewApp(), fn ($query) => $query->whereNull('messages.waiting'))
            ->where(fn ($query) => $query->whereRaw("messages.body like ? escape '!'", [$like])
                ->orWhereExists(fn ($files) => $files->from('workspace_chat_files')->whereColumn('message_seq', 'messages.seq')->whereIn('kind', ['file', 'music'])->whereRaw("workspace_chat_files.name like ? escape '!'", [$like])))
            ->orderByDesc('messages.seq')->limit($most)->get(['messages.*']);
        return array_map(fn ($row, $message) => ['chat' => $row->chat_id, 'message' => $message], $rows->all(), self::show($rows, $user->id));
    }

    /** One file, when this person may see the message it stands in. */
    public static function file(int|User $user, string $id): ?object
    {
        $user = $user instanceof User ? $user : User::findOrFail($user);
        $file = DB::table('workspace_chat_files')->where('id', $id)->first();
        $message = $file ? DB::table('workspace_chat_messages')->where('seq', $file->message_seq)->where('deleted', false)->when(!self::isNewApp(), fn ($query) => $query->whereNull('waiting'))->first(['chat_id', 'seq', 'waiting']) : null;
        if ($message) $file->waiting = $message->waiting === null ? null : (int) $message->waiting;
        return $message && self::mine($user)->where('chats.id', $message->chat_id)->where('mine.hidden_to', '<', $message->seq)->exists() ? $file : null;
    }

    public static function address(string $path): string
    {
        return rtrim('/'.trim((string) config('workspace.prefix'), '/'), '/').'/workspace/chats/'.$path;
    }

    /** @return list<array<string, mixed>> */
    public static function show(Collection $rows, int $me): array
    {
        $seqs = $rows->pluck('seq');
        $files = DB::table('workspace_chat_files')->whereIn('message_seq', $seqs)->orderBy('place')->get()->groupBy('message_seq');
        $reactions = DB::table('workspace_chat_reactions')->whereIn('message_seq', $seqs)->orderBy('user_id')->get()->groupBy('message_seq');
        $votes = DB::table('workspace_chat_votes')->whereIn('message_seq', $seqs)->orderBy('user_id')->get()->groupBy('message_seq');
        return $rows->map(fn ($row) => [
            'id' => $row->id, 'seq' => (int) $row->seq, 'from' => $row->note ? null : (int) $row->user_id, 'author' => $row->author, 'text' => (string) $row->body,
            'at' => Carbon::parse($row->created_at)->getTimestamp(), 'media' => $files->get($row->seq, collect())->map(fn ($file) => self::media($file) + (self::isNewApp() ? ['waiting' => $row->waiting === null ? null : (int) $row->waiting] : []))->values()->all(),
            'poll' => $row->poll ? self::poll(json_decode($row->poll, true), $votes->get($row->seq, collect()), (int) $row->seq, $me) : null,
            'spot' => $row->spot ? json_decode($row->spot, true) : null, 'replyTo' => $row->reply_to, 'forwardedFrom' => $row->forwarded_from,
            'reactions' => $reactions->get($row->seq, collect())->groupBy('emoji')->map(fn ($all, $emoji) => ['emoji' => (string) $emoji, 'people' => $all->pluck('user_id')->map(intval(...))->all()])->values()->all(),
            'isEdited' => (bool) $row->edited, 'isPinned' => (bool) $row->pinned,
        ])->values()->all();
    }

    private static function media(object $file): array
    {
        return ['id' => $file->id, 'kind' => $file->kind, 'address' => self::address('files/'.$file->id), 'preview' => $file->preview ? self::address("files/{$file->id}/preview") : null,
            'name' => $file->name, 'bytes' => (int) $file->bytes, 'width' => $file->width ? (int) $file->width : null, 'height' => $file->height ? (int) $file->height : null,
            'seconds' => $file->seconds !== null ? (float) $file->seconds : null, 'wave' => json_decode($file->wave ?? '[]', true) ?: []];
    }

    private static function poll(array $poll, Collection $votes, int $seq, int $me): array
    {
        // A secret poll counts its voters without saying who they are: a number that means nothing stands for each.
        $who = fn (int $user) => $poll['showsVoters'] || $user === $me ? $user : -hexdec(substr(hash_hmac('sha256', "$seq-$user", (string) config('app.key')), 0, 7)) - 1;
        return ['question' => $poll['question'], 'options' => array_map(fn ($text, $id) => ['id' => $id, 'text' => $text,
            'voters' => $votes->where('option', $id)->map(fn ($vote) => $who((int) $vote->user_id))->values()->all()], $poll['options'], array_keys($poll['options'])),
            'showsVoters' => $poll['showsVoters'], 'allowsMany' => $poll['allowsMany'], 'isChecklist' => $poll['isChecklist']];
    }

    /**
     * How far everybody else has read: the last message each of them has seen. Whoever has opened nothing yet is left out.
     * @return list<array{person: int, message: string}>
     */
    public static function places(object $room, int $me): array
    {
        $reads = DB::table('workspace_chat_reads as reads')->join('workspace_chat_members as members', fn ($join) => $join->on('members.chat_id', 'reads.chat_id')->on('members.user_id', 'reads.user_id'))
            ->where('reads.chat_id', $room->id)->where('reads.user_id', '<>', $me)->groupBy('reads.user_id')->orderBy('reads.user_id')->selectRaw('reads.user_id, max(reads.read_to) as read_to')->pluck('read_to', 'user_id');
        // Most have read to the same place, so few are looked up.
        $at = $reads->unique()->mapWithKeys(fn ($to) => [(int) $to => self::visible($room)->where('note', false)->where('seq', '<=', $to)->orderByDesc('seq')->value('id')]);
        return $reads->map(fn ($to, $person) => ['person' => (int) $person, 'message' => $at[(int) $to]])->filter(fn ($one) => $one['message'])->values()->all();
    }

    /** Who has seen this person's own newest messages, and when. With older messages on their way, theirs. @return array<string, array<int, int>> */
    public static function seen(object $room, int $me, ?\Illuminate\Support\Collection $older = null): array
    {
        $own = $older ? $older->where('user_id', $me)->pluck('id', 'seq') : self::visible($room)->where('user_id', $me)->orderByDesc('seq')->limit(self::PAGE)->pluck('id', 'seq');
        if ($own->isEmpty()) return [];
        $own = $own->sortKeys();
        $reads = DB::table('workspace_chat_reads')->where('chat_id', $room->id)->where('user_id', '<>', $me)->where('read_to', '>=', $own->keys()->first())->orderBy('id')->get(['user_id', 'read_to', 'created_at']);
        $seen = [];
        // Both go forward, so a look is never compared twice with the same message.
        foreach ($reads->groupBy('user_id') as $person => $looks) {
            $place = 0;
            foreach ($own as $seq => $id) {
                while (isset($looks[$place]) && $looks[$place]->read_to < $seq) $place++;
                if (! isset($looks[$place])) break;
                $seen[$id][(int) $person] = Carbon::parse($looks[$place]->created_at)->getTimestamp();
            }
        }
        return $seen;
    }

    /** Who has seen one message and when, whoever comes first stands first. Only who is still in the chat, without its writer. @return list<array{person: int, at: int}> */
    public static function seenBy(object $room, object $message): array
    {
        return DB::table('workspace_chat_reads as looks')->join('workspace_chat_members as members', fn ($join) => $join->on('members.chat_id', 'looks.chat_id')->on('members.user_id', 'looks.user_id'))
            ->where('looks.chat_id', $room->id)->where('looks.read_to', '>=', $message->seq)->where('looks.user_id', '<>', $message->user_id ?? 0)
            ->groupBy('looks.user_id')->selectRaw('looks.user_id as person, min(looks.id) as place, min(looks.created_at) as moment')->orderBy('place')->get()
            ->map(fn ($one) => ['person' => (int) $one->person, 'at' => Carbon::parse($one->moment)->getTimestamp()])->all();
    }

    /** Every day with messages and the first of them, for the calendar. @return list<array{day: string, message: string, at: int}> */
    public static function days(object $room): array
    {
        $first = self::visible($room)->where('note', false)->groupByRaw('date(created_at)')->selectRaw('min(seq) as seq')->pluck('seq');
        return DB::table('workspace_chat_messages')->whereIn('seq', $first)->orderBy('seq')->get(['id', 'created_at'])->map(function ($one) {
            $at = Carbon::parse($one->created_at);
            return ['day' => $at->format('Y-m-d'), 'message' => $one->id, 'at' => $at->getTimestamp()];
        })->all();
    }

    /** How many messages a phone gets at once above "before": a page, or as many as it takes to reach "to" and a little of what stands above it. */
    public static function reach(object $room, int $before, ?string $to): int
    {
        $seq = $to ? self::visible($room)->where('id', $to)->value('seq') : null;
        if (!$seq || $seq >= $before) return self::PAGE;
        return max(self::PAGE, min(self::FAR, self::visible($room)->where('seq', '>=', $seq)->where('seq', '<', $before)->count() + 20));
    }

    // MARK: The list

    /** @return list<array<string, mixed>> */
    public static function list(User $user): array
    {
        $rows = self::mine($user)->orderByRaw('mine.pin is null')->orderBy('mine.pin')->get(['chats.*', 'mine.standing', 'mine.hidden_to', 'mine.read_to', 'mine.marked_unread', 'mine.muted', 'mine.archived', 'mine.pin']);
        if ($rows->isEmpty()) return [];
        $ids = $rows->pluck('id');
        $shown = fn () => DB::table('workspace_chat_messages as messages')->join('workspace_chat_members as mine', fn ($join) => $join->on('mine.chat_id', '=', 'messages.chat_id')->where('mine.user_id', $user->id))
            ->whereIn('messages.chat_id', $ids)->where('messages.deleted', false)->when(!self::isNewApp(), fn ($query) => $query->whereNull('messages.waiting'))->whereColumn('messages.seq', '>', 'mine.hidden_to');
        $unread = $shown()->where('messages.note', false)->whereColumn('messages.seq', '>', 'mine.read_to')->where(fn ($query) => $query->whereNull('messages.user_id')->orWhere('messages.user_id', '<>', $user->id))
            ->groupBy('messages.chat_id')->selectRaw('messages.chat_id, count(*) as total')->pluck('total', 'chat_id');
        $newest = $shown()->groupBy('messages.chat_id')->selectRaw('max(messages.seq) as seq')->pluck('seq');
        $last = collect(self::show(DB::table('workspace_chat_messages')->whereIn('seq', $newest)->get(), $user->id))->keyBy('id');
        $lastOf = DB::table('workspace_chat_messages')->whereIn('seq', $newest)->pluck('id', 'chat_id');
        $pinnedRows = $shown()->where('messages.pinned', true)->orderBy('messages.seq')->get(['messages.*']);
        $pinned = collect(self::show($pinnedRows, $user->id))->keyBy('id');
        $people = self::people(DB::table('workspace_chat_members')->whereIn('chat_id', $ids)->pluck('user_id')->unique());
        $members = DB::table('workspace_chat_members')->whereIn('chat_id', $ids)->orderByRaw("case standing when 'owner' then 0 when 'admin' then 1 else 2 end")->orderBy('user_id')->get(['chat_id', 'user_id', 'standing'])->groupBy('chat_id');
        $clients = Client::whereIn('id', $rows->pluck('client_id')->filter())->get()->keyBy('id');
        return $rows->map(function ($row) use ($unread, $last, $lastOf, $pinnedRows, $pinned, $people, $members, $clients) {
            $client = $clients->get($row->client_id);
            return ['id' => $row->id, 'kind' => $row->kind, 'name' => $row->name !== '' ? $row->name : ($client?->name ?? 'Group'), 'about' => (string) $row->about,
                'photo' => $row->photo ? self::address("{$row->id}/photo?v=".substr($row->photo, 0, 8)) : $client?->main_logo_url, 'clientId' => $row->client_id ? (int) $row->client_id : null,
                'people' => $members->get($row->id, collect())->filter(fn ($one) => isset($people[$one->user_id]) && ($row->kind === 'client' || !$people[$one->user_id]['isClient']))
                    ->map(fn ($one) => ['standing' => $one->standing] + $people[$one->user_id])->values()->all(),
                'rules' => self::rules($row), 'last' => $last->get($lastOf->get($row->id)), 'unread' => (int) $unread->get($row->id, 0), 'revision' => (int) $row->revision,
                'isMarkedUnread' => (bool) $row->marked_unread, 'isPinned' => $row->pin !== null, 'isMuted' => (bool) $row->muted, 'isArchived' => (bool) $row->archived,
                'pinned' => $pinnedRows->where('chat_id', $row->id)->map(fn ($one) => $pinned[$one->id])->values()->all()];
        })->all();
    }

    /** Names, pictures and whether they are here now. Never an email. @return array<int, array<string, mixed>> */
    public static function people(Collection $ids): array
    {
        $here = DB::table('workspace_activity_presence')->whereIn('user_id', $ids)->pluck('last_seen_at', 'user_id');
        return User::with('roles:id,slug,name')->where('is_active', true)->whereIn('id', $ids)->orderBy('name')->get(['id', 'name', 'avatar', 'client_id'])->mapWithKeys(function (User $one) use ($here) {
            $seen = $here->get($one->id) ? Carbon::parse($here->get($one->id)) : null;
            $isClient = $one->roles->contains('slug', 'client');
            return [$one->id => ['id' => $one->id, 'name' => $one->name, 'photo' => $one->avatar_url, 'tag' => $isClient ? 'Client' : $one->roles->first(fn ($role) => $role->slug !== 'viola-staff')?->name,
                'isClient' => $isClient, 'clientId' => $one->client_id, 'isOnline' => $seen !== null && $seen->isAfter(now()->subSeconds(90)), 'lastSeen' => $seen?->getTimestamp()]];
        })->all();
    }
}
