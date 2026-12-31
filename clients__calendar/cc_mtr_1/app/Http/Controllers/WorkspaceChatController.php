<?php

namespace App\Http\Controllers;

use App\Jobs\DeliverChatPush;
use App\Models\User;
use App\Support\ChatDoing;
use App\Support\ChatFiles;
use App\Support\Chats;
use App\Support\ChatUploads;
use App\Support\ChatVault;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\HeaderUtils;

class WorkspaceChatController extends Controller
{
    private const CHUNK_KB = 8192;
    private const AWAY = 'Not available right now. Try again.';
    /** What a phone may keep of the chats until a super admin says otherwise. */
    private const PHONE_GB = 50;

    private function answer(array $data = ['ok' => true], int $status = 200)
    {
        return response()->json($data, $status)->header('Cache-Control', 'no-store, private');
    }

    private function room(Request $request, string $id, ?string $right = null, string $words = 'You cannot do this in this chat.'): object
    {
        $room = Chats::room($request->user(), $id);
        abort_if($right && !Chats::may($room, $right), 403, $words);
        return $room;
    }

    private function message(object $room, string $id): object
    {
        $message = Chats::visible($room)->where('id', $id)->where('note', false)->first();
        abort_unless($message, 404);
        return $message;
    }

    /** A change to a message, with the new revision that tells the phones about it. */
    private function mark(object $room, object $message, array $change = []): void
    {
        DB::table('workspace_chat_messages')->where('seq', $message->seq)->update($change + ['revision' => Chats::touch($room->id)]);
    }

    // MARK: The list

    public function index(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        Chats::prepare();
        $people = [];
        if (!$user->isClient()) {
            // The accounts of clients are only for those who may put them into their company's group.
            $people = Chats::people(User::where('is_active', true)->pluck('id'));
            if (!$user->isSuperAdmin()) $people = array_filter($people, fn ($one) => !$one['isClient']);
        }
        return $this->answer(['chats' => Chats::list($user), 'people' => array_values($people), 'files' => ['limits' => ChatFiles::limits(), 'phone' => (int) (DB::table('workspace_chat_storage')->where('user_id', $user->id)->value('gb') ?? self::PHONE_GB)]]);
    }

    /** How much each phone keeps: the team, and the clients who are in a chat. */
    private function keepers(Request $request)
    {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
        return User::where('is_active', true)->where(fn ($query) => $query->whereDoesntHave('roles', fn ($roles) => $roles->where('slug', 'client'))->orWhereIn('id', DB::table('workspace_chat_members')->select('user_id')));
    }

    public function storage(Request $request)
    {
        $people = $this->keepers($request)->orderBy('id')->pluck('id'); $set = DB::table('workspace_chat_storage')->pluck('gb', 'user_id');
        return $this->answer(['people' => $people->map(fn ($id) => ['id' => $id, 'gb' => (int) ($set[$id] ?? self::PHONE_GB)])->all()]);
    }

    public function keep(Request $request, int $person)
    {
        abort_unless($this->keepers($request)->whereKey($person)->exists(), 404);
        DB::table('workspace_chat_storage')->updateOrInsert(['user_id' => $person], $request->validate(['gb' => 'required|integer|min:1|max:1000']));
        return $this->answer();
    }

    public function store(Request $request)
    {
        $user = $request->user();
        abort_if(!$user->is_active || $user->isClient(), 403);
        $data = $request->validate(['id' => 'required|uuid', 'name' => 'required|string|max:120', 'people' => 'present|array|max:200', 'people.*' => 'integer']);
        if ($there = DB::table('workspace_chats')->where('id', $data['id'])->first()) {
            abort_unless((int) $there->created_by === $user->id, 409, 'This group is there already.');
            return $this->answer(['id' => $data['id']]);
        }
        $people = $this->allowed((object) ['kind' => 'group', 'client_id' => null], $data['people']);
        DB::transaction(function () use ($data, $user, $people) {
            DB::table('workspace_chats')->insert(['id' => $data['id'], 'kind' => 'group', 'name' => trim($data['name']), 'created_by' => $user->id, 'created_at' => now(), 'updated_at' => now()]);
            Chats::enter($data['id'], $user->id, 'owner', true);
            foreach ($people as $one) Chats::enter($data['id'], $one->id, 'member', true);
            Chats::note($data['id'], $user->name.' made the group');
        });
        return $this->answer(['id' => $data['id']], 201);
    }

    /** The team everywhere, and a client only in the group of their own company. */
    private function allowed(object $chat, array $ids)
    {
        $people = User::with('roles:id,slug')->where('is_active', true)->whereIn('id', $ids)->get();
        abort_if($people->count() !== count(array_unique($ids)), 422, 'Somebody you chose is not here any more.');
        foreach ($people as $one) {
            if ($one->roles->contains('slug', 'client')) abort_unless($chat->kind === 'client' && $one->client_id && $one->client_id === (int) $chat->client_id, 422, 'A client can only join the group of their own company.');
        }
        return $people;
    }

    public function update(Request $request, string $id)
    {
        $room = $this->room($request, $id);
        $data = $request->validate([
            'muted' => 'sometimes|boolean', 'markedUnread' => 'sometimes|boolean', 'name' => 'sometimes|string|max:120', 'about' => 'sometimes|nullable|string|max:500', 'photo' => 'sometimes|nullable|uuid',
            'rules' => 'sometimes|array', 'rules.canSend' => 'boolean', 'rules.canSendMedia' => 'boolean', 'rules.canAdd' => 'boolean', 'rules.canPin' => 'boolean', 'rules.canChangeInfo' => 'boolean',
            'rules.seesHistory' => 'boolean', 'rules.reactions' => Rule::in(['all', 'some', 'none']), 'rules.pause' => Rule::in([0, 5, 10, 30, 60, 300, 900, 3600]),
        ]);
        abort_if(array_intersect_key($data, ['name' => 1, 'about' => 1, 'photo' => 1]) && !Chats::may($room, 'changeInfo'), 403, 'Only an administrator can change this group.');
        abort_if(isset($data['rules']) && !Chats::may($room, 'manage'), 403, 'Only an administrator can change the rules.');
        $mine = array_filter(['muted' => $data['muted'] ?? null, 'marked_unread' => $data['markedUnread'] ?? null], fn ($one) => $one !== null);
        if ($mine) DB::table('workspace_chat_members')->where('chat_id', $id)->where('user_id', $request->user()->id)->update($mine);
        $change = [];
        if (isset($data['name'])) {
            // A client's group keeps following the client's name until it gets one of its own.
            $change['name'] = $room->client_id && trim($data['name']) === DB::table('clients')->where('id', $room->client_id)->value('name') ? '' : trim($data['name']);
            abort_if($change['name'] === '' && !$room->client_id, 422, 'Write a name first.');
        }
        if (array_key_exists('about', $data)) $change['about'] = trim((string) $data['about']);
        if (array_key_exists('photo', $data)) $change['photo'] = $data['photo'] ? ChatFiles::face($id, $request->user()->id, $data['photo']) : null;
        if (isset($data['rules'])) $change['rules'] = json_encode(array_intersect_key($data['rules'], Chats::RULES) + $room->rules);
        if ($change) {
            DB::transaction(function () use ($id, $change) { DB::table('workspace_chats')->where('id', $id)->update($change); Chats::touch($id); });
            if (array_key_exists('photo', $change) && $room->photo) Storage::disk('local')->deleteDirectory('chats/'.$room->photo);
        }
        return $this->answer();
    }

    public function photo(Request $request, string $id)
    {
        $room = $this->room($request, $id);
        $path = $room->photo ? Storage::disk('local')->path("chats/{$room->photo}/poster.jpg") : null;
        abort_unless($path && is_file($path), 404);
        return response()->file($path, ['Content-Type' => 'image/jpeg', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, max-age=86400']);
    }

    /** For the alert on a phone that sleeps: the address is its own proof (ChatAlertFace.php). */
    public function face(string $id, string $version, int $until, string $proof)
    {
        $file = \App\Support\ChatAlertFace::open($id, $version, $until, $proof);
        abort_unless($file, 404);
        return response()->file($file[0], ['Content-Type' => $file[1], 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, max-age=604800']);
    }

    public function read(Request $request)
    {
        $user = $request->user();
        $data = $request->validate(['chats' => 'required|array|max:500', 'chats.*.id' => 'required|uuid', 'chats.*.upTo' => 'sometimes|nullable|uuid']);
        $rooms = Chats::mine($user)->whereIn('chats.id', array_column($data['chats'], 'id'))->get(['chats.id', 'mine.hidden_to', 'mine.read_to', 'mine.marked_unread'])->keyBy('id');
        foreach ($data['chats'] as $one) {
            if (!$room = $rooms->get($one['id'])) continue;
            $to = isset($one['upTo']) ? (int) Chats::visible($room)->where('id', $one['upTo'])->value('seq') : (int) Chats::visible($room)->max('seq');
            $row = fn () => DB::table('workspace_chat_members')->where('chat_id', $room->id)->where('user_id', $user->id);
            if ($room->marked_unread) $row()->update(['marked_unread' => false]);
            // Two devices may tell at once: only the one that moves it on writes down when.
            if ($row()->where('read_to', '<', $to)->update(['read_to' => $to])) {
                $isNew = DB::table('workspace_chat_messages')->where('chat_id', $room->id)->whereBetween('seq', [$room->read_to + 1, $to])->where('note', false)->exists();
                if ($isNew) DB::table('workspace_chat_reads')->insert(['chat_id' => $room->id, 'user_id' => $user->id, 'read_to' => $to, 'created_at' => now()]);
            }
        }
        return $this->answer();
    }

    public function archive(Request $request)
    {
        $data = $request->validate(['ids' => 'required|array|max:500', 'ids.*' => 'uuid', 'away' => 'required|boolean']);
        DB::table('workspace_chat_members')->where('user_id', $request->user()->id)->whereIn('chat_id', $data['ids'])->update(['archived' => $data['away'], 'pin' => null]);
        return $this->answer();
    }

    public function pins(Request $request)
    {
        $data = $request->validate(['ids' => 'present|array|max:500', 'ids.*' => 'uuid']);
        $row = fn () => DB::table('workspace_chat_members')->where('user_id', $request->user()->id);
        DB::transaction(function () use ($row, $data) {
            $row()->update(['pin' => null]);
            foreach (array_values($data['ids']) as $place => $id) $row()->where('chat_id', $id)->update(['pin' => $place + 1]);
        });
        return $this->answer();
    }

    public function leave(Request $request)
    {
        $user = $request->user();
        $data = $request->validate(['ids' => 'required|array|max:500', 'ids.*' => 'uuid']);
        $rooms = array_map(fn ($id) => $this->room($request, $id), array_unique($data['ids']));
        foreach ($rooms as $room) {
            abort_if($room->kind === 'team', 422, 'Everybody of the team is in this chat. You can mute or archive it.');
            abort_if(Chats::staysIn($room, $user), 422, 'Viola Staff and Managers are in every client group for now. You can mute or archive it.');
            if ($room->kind === 'client' && $room->standing !== 'member') {
                abort_unless($this->others($room, $user->id)->where('standing', '<>', 'member')->exists(), 422, 'Make somebody else an administrator first.');
            }
        }
        foreach ($rooms as $room) $this->out($room, $user, $user->name.' left the group');
        return $this->answer();
    }

    private function others(object $room, int $user)
    {
        return DB::table('workspace_chat_members')->where('chat_id', $room->id)->where('user_id', '<>', $user);
    }

    private function out(object $room, User $user, string $words): void
    {
        $folders = [];
        DB::transaction(function () use ($room, $user, $words, &$folders) {
            DB::table('workspace_chats')->where('id', $room->id)->lockForUpdate()->first();
            DB::table('workspace_chat_members')->where('chat_id', $room->id)->where('user_id', $user->id)->delete();
            $next = $this->others($room, $user->id)->orderByRaw("case standing when 'owner' then 0 when 'admin' then 1 else 2 end")->orderBy('created_at')->orderBy('user_id')->first();
            if (!$next) {
                $folders = DB::table('workspace_chat_files')->whereIn('message_seq', DB::table('workspace_chat_messages')->where('chat_id', $room->id)->select('seq'))->pluck('folder')->all();
                if ($room->photo) $folders[] = $room->photo;
                DB::table('workspace_chats')->where('id', $room->id)->delete();
                return;
            }
            if ($room->kind === 'group' && $next->standing !== 'owner') DB::table('workspace_chat_members')->where('chat_id', $room->id)->where('user_id', $next->user_id)->update(['standing' => 'owner']);
            Chats::note($room->id, $words);
        });
        ChatFiles::forget($folders);
    }

    // MARK: People

    public function add(Request $request, string $id)
    {
        $room = $this->room($request, $id, 'add', 'You cannot add people to this group.');
        $data = $request->validate(['people' => 'required|array|max:200', 'people.*' => 'integer']);
        $people = $this->allowed($room, $data['people']);
        // Whether a client may read along is not for every member to say.
        abort_if($people->contains(fn ($one) => $one->roles->contains('slug', 'client')) && !Chats::may($room, 'manage'), 403, 'Only an administrator can add a client.');
        DB::transaction(function () use ($request, $room, $people) {
            $new = $people->filter(fn ($one) => Chats::enter($room->id, $one->id, 'member', $room->rules['seesHistory']));
            if ($new->isNotEmpty()) Chats::note($room->id, $request->user()->name.' added '.$new->pluck('name')->join(', ', ' and '));
        });
        return $this->answer();
    }

    public function standing(Request $request, string $id, int $person)
    {
        $room = $this->room($request, $id, 'manage', 'Only an administrator can do this.');
        $data = $request->validate(['standing' => ['required', Rule::in(['admin', 'member'])]]);
        $other = DB::table('workspace_chat_members')->where('chat_id', $id)->where('user_id', $person);
        abort_unless($now = (clone $other)->value('standing'), 404);
        abort_if($now === 'owner', 403, 'The one who made the group stays its administrator.');
        abort_if($data['standing'] === 'admin' && User::findOrFail($person)->isClient(), 422, 'A client cannot be an administrator.');
        abort_if($data['standing'] === 'member' && !$this->others($room, $person)->where('standing', '<>', 'member')->exists(), 422, 'Make somebody else an administrator first.');
        DB::transaction(function () use ($other, $data, $id) { $other->update(['standing' => $data['standing']]); Chats::touch($id); });
        return $this->answer();
    }

    public function remove(Request $request, string $id, int $person)
    {
        $room = $this->room($request, $id, 'manage', 'Only an administrator can do this.');
        abort_if($room->kind === 'team', 422, 'Everybody of the team is in this chat.');
        $standing = DB::table('workspace_chat_members')->where('chat_id', $id)->where('user_id', $person)->value('standing');
        abort_unless($standing, 404);
        abort_if($standing === 'owner' || $person === $request->user()->id, 403, 'This person cannot be removed.');
        $user = User::findOrFail($person);
        abort_if(Chats::staysIn($room, $user), 422, 'Viola Staff and Managers are in every client group for now.');
        $this->out($room, $user, $request->user()->name.' removed '.$user->name);
        return $this->answer();
    }

    // MARK: Messages

    public function messages(Request $request, string $id)
    {
        $room = $this->room($request, $id); $me = $request->user()->id;
        $data = $request->validate(['before' => 'sometimes|integer|min:1', 'to' => 'sometimes|uuid', 'since' => 'sometimes|integer|min:0']);
        $gone = []; $more = false; $isWhole = true;
        if (isset($data['since'])) {
            $changed = DB::table('workspace_chat_messages')->where('chat_id', $id)->where('seq', '>', $room->hidden_to)->where('revision', '>', $data['since'])->when(!Chats::isNewApp(), fn ($query) => $query->whereNull('waiting'))->orderBy('seq')->limit(301)->get();
            // After a long time away the newest page is quicker than every change.
            if ($changed->count() <= 300) { $rows = $changed->where('deleted', 0); $gone = $changed->where('deleted', 1)->pluck('id')->values()->all(); $isWhole = false; }
        }
        if ($isWhole) {
            $unread = isset($data['before']) ? 0 : min(300, Chats::visible($room)->where('seq', '>', $room->read_to)->where(fn ($query) => $query->whereNull('user_id')->orWhere('user_id', '!=', $me))->count() + 10);
            $limit = isset($data['before']) ? Chats::reach($room, (int) $data['before'], $data['to'] ?? null) : max(Chats::PAGE, $unread);
            $rows = Chats::visible($room)->when($data['before'] ?? null, fn ($query, $before) => $query->where('seq', '<', $before))->orderByDesc('seq')->limit($limit + 1)->get();
            $more = $rows->count() > $limit;
            $rows = $rows->take($limit)->reverse()->values();
        }
        $missing = $rows->pluck('reply_to')->filter()->diff($rows->pluck('id'));
        $quotes = $missing->isEmpty() ? collect() : Chats::visible($room)->whereIn('id', $missing)->get();
        return $this->answer(['messages' => Chats::show($rows, $me), 'quotes' => Chats::show($quotes, $me), 'gone' => $gone, 'more' => $more, 'isWhole' => $isWhole && !isset($data['before']),
            'revision' => (int) $room->revision, 'seen' => (object) array_map(fn ($one) => (object) $one, Chats::seen($room, $me, isset($data['before']) ? $rows : null)), 'places' => Chats::places($room, $me)]);
    }

    /** Who has seen this message and when, for everybody who can read it. */
    public function seen(Request $request, string $id, string $message)
    {
        $room = $this->room($request, $id);
        return $this->answer(['seen' => Chats::seenBy($room, $this->message($room, $message))]);
    }

    /** The days with messages, for the calendar of this chat. */
    public function days(Request $request, string $id)
    {
        return $this->answer(['days' => Chats::days($this->room($request, $id))]);
    }

    public function send(Request $request, string $id)
    {
        $user = $request->user();
        $room = $this->room($request, $id, 'send', 'Only administrators can write here.');
        $data = $request->validate([
            'id' => 'required|uuid', 'text' => 'nullable|string|max:8000', 'replyTo' => 'nullable|uuid', 'forwardedFrom' => 'nullable|string|max:255',
            'media' => 'sometimes|array|max:10', 'media.*.upload' => 'required_without:media.*.file|uuid', 'media.*.file' => 'uuid', 'media.*.kind' => ['required_with:media.*.upload', Rule::in(array_keys(ChatFiles::LIMITS))],
            'media.*.name' => 'nullable|string|max:255', 'media.*.seconds' => 'nullable|numeric|min:0|max:86400', 'media.*.wave' => 'nullable|array|max:200', 'media.*.wave.*' => 'integer|min:0|max:100',
            'poll' => 'nullable|array', 'poll.question' => 'required_with:poll|string|max:300', 'poll.options' => 'required_with:poll|array|min:1|max:12', 'poll.options.*' => 'required|string|max:200',
            'poll.showsVoters' => 'boolean', 'poll.allowsMany' => 'boolean', 'poll.isChecklist' => 'boolean',
            'spot' => 'nullable|array', 'spot.latitude' => 'required_with:spot|numeric|between:-90,90', 'spot.longitude' => 'required_with:spot|numeric|between:-180,180', 'spot.name' => 'nullable|string|max:200',
        ] + (Chats::isNewApp() ? ['media.*.waiting' => 'boolean', 'media.*.size' => 'required_if_accepted:media.*.waiting|integer|min:1', 'media.*.poster' => 'nullable|uuid',
            'media.*.width' => 'nullable|integer|min:1|max:100000', 'media.*.height' => 'nullable|integer|min:1|max:100000'] : []));
        // A bad connection sends the same message again.
        $again = function () use ($data, $id, $user) {
            $there = DB::table('workspace_chat_messages')->where('id', $data['id'])->first();
            if (!$there) return null;
            abort_unless($there->chat_id === $id && (int) $there->user_id === $user->id && !$there->deleted, 409, 'This message is there already.');
            return $this->answer(['message' => Chats::show(collect([$there]), $user->id)[0]]);
        };
        if ($answer = $again()) return $answer;
        $text = trim($data['text'] ?? ''); $media = $data['media'] ?? []; $poll = $data['poll'] ?? null; $spot = $data['spot'] ?? null;
        abort_if($text === '' && !$media && !$poll && !$spot, 422, 'Write something first.');
        abort_if(($media || $poll || $spot) && !Chats::may($room, 'sendMedia'), 403, 'Only administrators can send files here.');
        if ($room->standing === 'member' && $room->rules['pause'] > 0) {
            $last = DB::table('workspace_chat_messages')->where('chat_id', $id)->where('user_id', $user->id)->orderByDesc('seq')->value('created_at');
            $wait = $last ? $room->rules['pause'] - (int) \Carbon\Carbon::parse($last)->diffInSeconds(now()) : 0;
            abort_if($wait > 0, 422, "This group is in slow mode. Wait $wait seconds.");
        }
        $waiting = collect($media)->first(fn ($one) => !empty($one['waiting']) && !isset($one['file']));
        abort_if($waiting && count($media) > 1, 422, 'Send a file this large on its own.');
        $files = ChatFiles::take($user->id, $media);
        try {
            $seq = DB::transaction(function () use ($data, $id, $user, $room, $text, $poll, $spot, $files, $waiting) {
                $seq = DB::table('workspace_chat_messages')->insertGetId(['id' => $data['id'], 'chat_id' => $id, 'user_id' => $user->id, 'author' => $user->name, 'body' => $text,
                    'poll' => $poll ? json_encode(['question' => trim($poll['question']), 'options' => array_values(array_map('trim', $poll['options'])), 'showsVoters' => (bool) ($poll['showsVoters'] ?? true),
                        'allowsMany' => (bool) ($poll['allowsMany'] ?? false), 'isChecklist' => (bool) ($poll['isChecklist'] ?? false)]) : null,
                    'spot' => $spot ? json_encode(['latitude' => (float) $spot['latitude'], 'longitude' => (float) $spot['longitude'], 'name' => trim($spot['name'] ?? '')]) : null,
                    'reply_to' => isset($data['replyTo']) && Chats::visible($room)->where('id', $data['replyTo'])->exists() ? $data['replyTo'] : null, 'forwarded_from' => $data['forwardedFrom'] ?? null,
                    'revision' => Chats::touch($id), 'created_at' => now()], 'seq');
                foreach ($files as $file) DB::table('workspace_chat_files')->insert($file + ['message_seq' => $seq]);
                if ($waiting) {
                    // The others hear of it when the file is there.
                    DB::table('workspace_chat_messages')->where('seq', $seq)->update(['waiting' => ChatUploads::attach($user->id, $waiting, $seq)]);
                    return $seq;
                }
                ChatVault::keep($files);
                Chats::ring($id, $user->id, $seq, $text);
                return $seq;
            });
        } catch (\Illuminate\Database\UniqueConstraintViolationException $error) {
            // The same message came through twice at the same moment.
            ChatFiles::forget(array_column($files, 'folder'));
            return $again() ?? throw $error;
        } catch (\Throwable $error) {
            ChatFiles::forget(array_column($files, 'folder'));
            throw $error;
        }
        ChatFiles::clean($user->id, $media);
        ChatDoing::say($id, $user->id, null);
        return $this->answer(['message' => Chats::show(DB::table('workspace_chat_messages')->where('seq', $seq)->get(), $user->id)[0]], 201);
    }

    /** Who writes, records or sends something, in all chats of this person. */
    public function doing(Request $request)
    {
        $user = $request->user();
        return $this->answer(['doing' => ChatDoing::in(Chats::mine($user)->pluck('chats.id'), $user->id)]);
    }

    public function say(Request $request, string $id)
    {
        $data = $request->validate(['what' => ['present', 'nullable', Rule::in(ChatDoing::KINDS)]]);
        $this->room($request, $id, 'send', 'Only administrators can write here.');
        ChatDoing::say($id, $request->user()->id, $data['what']);
        return $this->answer();
    }

    /** Messages in all chats at once. The words come in the body, so they stand in no log of addresses. */
    public function search(Request $request)
    {
        $words = trim($request->validate(['words' => 'required|string|min:2|max:100'])['words']);
        abort_if(mb_strlen($words) < 2, 422, 'Write at least two letters.');
        return $this->answer(['found' => Chats::search($request->user(), $words)]);
    }

    /** All parts of a waiting file are there. The sender may say it again. */
    public function ready(Request $request, string $id, string $message)
    {
        $room = $this->room($request, $id); $one = $this->message($room, $message); $me = $request->user()->id;
        abort_unless((int) $one->user_id === $me, 403, 'Only its sender can do this.');
        $isDone = $one->waiting === null || ChatUploads::ready($one);
        $shown = ['message' => Chats::show(DB::table('workspace_chat_messages')->where('seq', $one->seq)->get(), $me)[0]];
        return $isDone ? $this->answer($shown) : $this->answer($shown + ['working' => true], 202);
    }

    public function edit(Request $request, string $id, string $message)
    {
        $room = $this->room($request, $id); $one = $this->message($room, $message);
        abort_unless((int) $one->user_id === $request->user()->id && $one->forwarded_from === null, 403, 'Only its writer can change a message.');
        $text = trim($request->validate(['text' => 'required|string|max:8000'])['text']);
        abort_if($text === '', 422, 'Write something first.');
        if ($text !== $one->body) DB::transaction(fn () => $this->mark($room, $one, ['body' => $text, 'edited' => true]));
        return $this->answer();
    }

    public function delete(Request $request, string $id)
    {
        $room = $this->room($request, $id);
        $data = $request->validate(['ids' => 'required|array|max:200', 'ids.*' => 'uuid']);
        $rows = Chats::visible($room)->whereIn('id', $data['ids'])->get();
        abort_if(!Chats::may($room, 'manage') && $rows->contains(fn ($one) => (int) $one->user_id !== $request->user()->id), 403, 'You can only delete your own messages.');
        Chats::erase($room->id, $rows);
        return $this->answer();
    }

    public function pin(Request $request, string $id, string $message)
    {
        $room = $this->room($request, $id, 'pin', 'Only administrators can pin here.'); $one = $this->message($room, $message);
        $isPinned = $request->validate(['pinned' => 'required|boolean'])['pinned'];
        if ((bool) $one->pinned === (bool) $isPinned) return $this->answer();
        DB::transaction(function () use ($room, $one, $isPinned, $request) {
            $this->mark($room, $one, ['pinned' => $isPinned]);
            $words = trim(preg_replace('/\s+/u', ' ', (string) $one->body)) ?: 'a message';
            if ($isPinned) Chats::note($room->id, $request->user()->name." pinned “\u{2068}".mb_substr($words, 0, 28).(mb_strlen($words) > 28 ? '…' : '')."\u{2069}”");
        });
        return $this->answer();
    }

    public function react(Request $request, string $id, string $message)
    {
        $room = $this->room($request, $id); $one = $this->message($room, $message);
        abort_if($room->rules['reactions'] === 'none', 403, 'Reactions are off in this group.');
        // Pictures only, never words.
        $emoji = $request->validate(['emoji' => ['present', 'nullable', 'string', 'max:20', 'regex:/^(?:[\x{A9}\x{AE}\x{203C}-\x{2BFF}\x{3030}\x{303D}\x{3297}\x{3299}\x{1F000}-\x{1FAFF}]|[0-9#*](?=\x{FE0F}?\x{20E3}))[\x{A9}\x{AE}\x{203C}-\x{2BFF}\x{3030}\x{303D}\x{3297}\x{3299}\x{1F000}-\x{1FAFF}\x{200D}\x{FE0F}\x{20E3}\x{E0020}-\x{E007F}]*$/u']])['emoji'];
        abort_if($emoji !== null && $room->rules['reactions'] === 'some' && !in_array($emoji, Chats::QUICK, true), 403, 'This group uses only the seven quick reactions.');
        DB::transaction(function () use ($room, $one, $emoji, $request) {
            $this->mark($room, $one);
            $row = ['message_seq' => $one->seq, 'user_id' => $request->user()->id];
            if ($emoji === null) DB::table('workspace_chat_reactions')->where($row)->delete(); else DB::table('workspace_chat_reactions')->updateOrInsert($row, ['emoji' => $emoji]);
        });
        if ($emoji !== null) $this->ringForReaction($room->id, $one, $request->user()->id);
        return $this->answer();
    }

    /** Only the writer of the message hears of it, and once for each person. */
    private function ringForReaction(string $chat, object $message, int $from): void
    {
        $writer = (int) $message->user_id;
        if (!$writer || $writer === $from || !DB::table('workspace_chat_members')->where('chat_id', $chat)->where('user_id', $writer)->where('muted', false)->exists()) return;
        $devices = DB::table('workspace_push_subscriptions')->where('user_id', $writer)->pluck('id');
        if ($devices->isEmpty() || !Cache::add(DeliverChatPush::reactionKey($message->seq, $from), 1, now()->addDay())) return;
        foreach ($devices as $device) DeliverChatPush::dispatch($device, $writer, $message->seq, $from)->afterCommit();
    }

    public function vote(Request $request, string $id, string $message)
    {
        $room = $this->room($request, $id); $one = $this->message($room, $message);
        $poll = json_decode($one->poll ?? 'null', true);
        $option = $request->validate(['option' => 'required|integer|min:0'])['option'];
        abort_unless(isset($poll['options'][$option]), 422, 'This answer is not there.');
        DB::transaction(function () use ($room, $one, $poll, $option, $request) {
            $this->mark($room, $one);
            $all = fn () => DB::table('workspace_chat_votes')->where('message_seq', $one->seq); $me = $request->user()->id;
            $had = $all()->where('option', $option)->when(!$poll['isChecklist'], fn ($query) => $query->where('user_id', $me))->exists();
            // A line of a list is done or not, whoever ticked it. With one answer each, a new one takes the place of the last.
            if ($poll['isChecklist']) $all()->where('option', $option)->delete(); elseif ($had || !$poll['allowsMany']) $all()->where('user_id', $me)->when($poll['allowsMany'], fn ($query) => $query->where('option', $option))->delete();
            if (!$had) $all()->insert(['message_seq' => $one->seq, 'user_id' => $me, 'option' => $option]);
        });
        return $this->answer();
    }

    // MARK: Files

    public function upload(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active && Chats::mine($user)->exists(), 403);
        $data = $request->validate(['upload' => 'required|uuid', 'offset' => 'required|integer|min:0', 'size' => 'required|integer|min:1|max:'.(max(ChatFiles::limits()) * 1048576), 'file' => 'required|file|max:'.self::CHUNK_KB]);
        $length = $data['file']->getSize(); $offset = (int) $data['offset'];
        abort_if($length < 1 || $offset + $length > (int) $data['size'], 422);
        $disk = Storage::disk('local'); $isNew = Chats::isNewApp(); $path = ChatFiles::part($user->id, $data['upload']);
        // One that began already may finish.
        abort_if((int) $data['size'] > ChatVault::LARGE && !$disk->exists($path) && !ChatUploads::of($user->id, $data['upload']) && ChatVault::isFullFor((int) $data['size']), 422, ChatFiles::FULL);
        $disk->makeDirectory('chats/uploads');
        $out = fopen($disk->path($path), 'c+b');
        abort_unless($out && flock($out, LOCK_EX), 507, 'Cannot open upload storage.');
        try {
            $current = fstat($out)['size'];
            if ($isNew) ChatUploads::allow($user->id, $data['upload'], $offset, (int) $data['size']); else abort_if($offset > $current, 409, 'Upload offset does not match.');
            $in = fopen($data['file']->getPathname(), 'rb');
            fseek($out, $offset);
            // A repeated part (lost answer) simply writes the same bytes again.
            $written = stream_copy_to_stream($in, $out);
            fclose($in);
            if ($written !== $length || !fflush($out)) { ftruncate($out, $current); abort(507, 'Not enough storage to finish the upload.'); }
            if ($isNew) return $this->answer(ChatUploads::wrote($user->id, $data['upload'], $offset, $length, (int) $data['size']));
        } finally {
            fclose($out);
        }
        return $this->answer(['received' => $offset + $length]);
    }

    /** Which parts are there, so that a phone goes on where it stopped. */
    public function uploaded(Request $request, string $upload)
    {
        $row = ChatUploads::of($request->user()->id, $upload);
        return $this->answer(['received' => ChatUploads::received($row), 'parts' => ChatUploads::parts($row)]);
    }

    public function file(Request $request, string $id) { return $this->serve($request, $id, 'file'); }
    public function preview(Request $request, string $id) { return $this->serve($request, $id, 'preview'); }

    private function serve(Request $request, string $id, string $part)
    {
        $file = Chats::file($request->user(), $id);
        $path = $file && $file->$part ? "chats/{$file->folder}/{$file->$part}" : null;
        abort_if($path && $part === 'file' && $file->waiting !== null, 409, 'This file is still on its way.');
        $away = $path && !Storage::disk('local')->exists($path) ? ChatVault::away($file->folder, $part) : null;
        abort_unless($path && ($away || Storage::disk('local')->exists($path)), 404);
        $mime = ['mp4' => 'video/mp4', 'm4a' => 'audio/mp4', 'jpg' => 'image/jpeg'][pathinfo($path, PATHINFO_EXTENSION)] ?? null;
        $isLarge = $away && $away->bytes > config('services.chat_files.fetch_mb') * 1048576;
        // The gateway cannot send these from the disk. It asks again as the phone did, on a line that holds up nobody else.
        if ((!$mime || $isLarge) && $request->header('X-Viola-Story-File') === '1' && $request->header('X-Viola-Again') === '1') return response('', 200, ['X-Viola-Again' => '1', 'Cache-Control' => 'private, no-store']);
        abort_if($away && !$isLarge && !ChatVault::fetch($away, 18), 503, self::AWAY);
        if ($isLarge && !($mime && $request->header('X-Viola-Story-File') === '1')) return $this->passOn($request, $away, $mime, $file->name ?: 'File');
        // What people send as a file is only ever saved: opened as a page it could act in the reader's name.
        if (!$mime) return response()->download(Storage::disk('local')->path($path), $file->name ?: 'File', ['Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
        // The gateway sends the file itself, see StoryController.
        if ($request->header('X-Viola-Story-File') === '1') return response('', 200, ['Content-Type' => $mime, 'X-Viola-Story-File' => $path, 'Cache-Control' => 'private, no-store']);
        return response()->file(Storage::disk('local')->path($path), ['Content-Type' => $mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, max-age=3600']);
    }

    /** A large older file, sent on while it arrives from outside: the same answer as from the shelf, in the part that was asked. */
    private function passOn(Request $request, object $row, ?string $mime, string $name)
    {
        $size = (int) $row->bytes; $tag = '"'.substr($row->sha256, 0, 32).'"'; $from = 0; $to = $size - 1; $isPart = false;
        $head = ['Content-Type' => $mime ?? 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff', 'Accept-Ranges' => 'bytes', 'ETag' => $tag, 'Cache-Control' => $mime ? 'private, max-age=3600' : 'private, no-store']
            + ($mime ? [] : ['Content-Disposition' => HeaderUtils::makeDisposition('attachment', $name, str_replace('%', '', Str::ascii($name)))]);
        if (preg_match('/^bytes=(\d*)-(\d*)$/', (string) $request->header('Range'), $match) && $match[1].$match[2] !== '' && in_array($request->header('If-Range') ?: $tag, [$tag], true)) {
            $start = $match[1] !== '' ? (int) $match[1] : max(0, $size - (int) $match[2]);
            $end = $match[1] !== '' && $match[2] !== '' ? min((int) $match[2], $size - 1) : $size - 1;
            if ($start >= $size) return response('', 416, ['Content-Range' => "bytes */$size"] + $head);
            if ($start <= $end) { [$from, $to] = [$start, $end]; $isPart = true; }
        }
        $pieces = $request->isMethod('HEAD') ? [] : ChatVault::read($row, $isPart ? $from : null, $isPart ? $to : null);
        abort_if($pieces === null, 503, self::AWAY);
        return response()->stream(function () use ($pieces) {
            ignore_user_abort(true); set_time_limit(0);
            try {
                foreach ($pieces as $piece) {
                    echo $piece;
                    if (ob_get_level()) ob_flush();
                    flush();
                    if (connection_aborted()) break;
                }
            } catch (\Throwable $error) { report($error); } // the phone sees that bytes are missing and asks for the rest
        }, $isPart ? 206 : 200, ['Content-Length' => (string) ($to - $from + 1)] + ($isPart ? ['Content-Range' => "bytes $from-$to/$size"] : []) + $head);
    }
}
