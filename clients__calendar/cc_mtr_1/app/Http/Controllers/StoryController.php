<?php

namespace App\Http\Controllers;

use App\Models\Story;
use App\Models\User;
use App\Support\StoryAccess;
use App\Support\StoryAhead;
use App\Support\StoryExtras;
use App\Support\StoryMedia;
use App\Support\StoryNotice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class StoryController extends Controller
{
    private const CHUNK_KB = 8192;

    public function index(Request $request)
    {
        return response()->json(['stories' => StoryAccess::feed($request->user())])->header('Cache-Control', 'no-store, private');
    }

    public function archive(Request $request)
    {
        $data = $request->validate(['before' => 'nullable|integer|min:1', 'month' => 'nullable|date_format:Y-m']);
        return response()->json(StoryAccess::archive($request->user(), isset($data['before']) ? (int) $data['before'] : null, $data['month'] ?? null))->header('Cache-Control', 'no-store, private');
    }

    /** People and roles this person may share with. */
    public function options(Request $request)
    {
        $can = $this->canPost($request);
        $users = [];
        if (in_array('users', $can['share'])) {
            $users = User::with('roles:id,slug')->where('is_active', true)->whereKeyNot($request->user()->id)->orderBy('name')->get()
                ->map(fn ($user) => ['id' => $user->id, 'name' => $user->name, 'avatar' => $user->avatar_url, 'client' => $user->roles->contains('slug', 'client')])
                ->reject(fn ($user) => $user['client'] && !in_array('clients', $can['share']))->values();
        }
        $roles = in_array('roles', $can['share']) ? DB::table('roles')->where('slug', '!=', 'client')->orderBy('name')->get(['id', 'name']) : [];
        return response()->json(['users' => $users, 'roles' => $roles])->header('Cache-Control', 'no-store, private');
    }

    /** Team members for "@". Names and photos only. */
    public function people(Request $request)
    {
        $this->canPost($request);
        return response()->json(['users' => StoryExtras::people($request->user())->orderBy('name')->get(['id', 'name', 'avatar'])
            ->map(fn ($user) => ['id' => $user->id, 'name' => $user->name, 'avatar' => $user->avatar_url])])->header('Cache-Control', 'no-store, private');
    }

    /** The files to keep ready on this device: for the service worker and hidden tabs. */
    public function ahead(Request $request)
    {
        return response()->json(StoryAhead::list($request->user()))->header('Cache-Control', 'no-store, private');
    }

    /** The same for a phone app in the background, which shows its ticket instead of a login. */
    public function aheadPhone(Request $request)
    {
        $this->ticket($request);
        return $this->ahead($request);
    }

    public function aheadFile(Request $request, int $id, string $part)
    {
        $this->ticket($request);
        return $this->$part($request, $id);
    }

    private function ticket(Request $request): void
    {
        $user = StoryAhead::person((string) $request->header('X-Story-Ticket'));
        abort_unless($user, 404);
        $request->setUserResolver(fn () => $user);
    }

    /** Notices to who is mentioned, and the files to everyone's phones. */
    private function tell(Story $story): void
    {
        rescue(fn () => StoryNotice::mentions($story));
        dispatch(fn () => rescue(fn () => StoryAhead::tell($story)))->afterResponse();
    }

    public function upload(Request $request)
    {
        $can = $this->canPost($request);
        $data = $request->validate([
            'upload' => 'required|uuid', 'kind' => ['required', Rule::in(['photo', 'video', 'audio'])],
            'offset' => 'required|integer|min:0', 'size' => 'required|integer|min:1', 'file' => 'required|file|max:'.self::CHUNK_KB,
        ]);
        abort_unless($data['kind'] === 'audio' || $can[$data['kind']], 403);
        $limit = ['photo' => 30, 'video' => $can['video_mb'], 'audio' => StoryMedia::SOUND_MB][$data['kind']];
        abort_if((int) $data['size'] > $limit * 1048576, 422, "The file is larger than {$limit} MB.");
        $length = $data['file']->getSize();
        $offset = (int) $data['offset'];
        abort_if($length < 1 || $offset + $length > (int) $data['size'], 422);
        $disk = Storage::disk('local');
        $disk->makeDirectory('stories/uploads');
        $out = fopen($disk->path(StoryMedia::part($request->user()->id, $data['upload'])), 'c+b');
        abort_unless($out && flock($out, LOCK_EX), 507, 'Cannot open upload storage.');
        try {
            $current = fstat($out)['size'];
            abort_if($offset > $current, 409, 'Upload offset does not match.');
            $in = fopen($data['file']->getPathname(), 'rb');
            fseek($out, $offset);
            // A repeated part (lost answer) simply writes the same bytes again.
            $written = stream_copy_to_stream($in, $out);
            fclose($in);
            if ($written !== $length || !fflush($out)) {
                ftruncate($out, $current);
                abort(507, 'Not enough storage to finish the upload.');
            }
        } finally {
            fclose($out);
        }
        return response()->json(['received' => $offset + $length]);
    }

    public function store(Request $request)
    {
        $can = $this->canPost($request);
        $user = $request->user();
        $data = $request->validate([
            'kind' => ['required', Rule::in(['photo', 'video', 'text'])],
            'upload' => 'required_unless:kind,text|nullable|uuid',
            // The part of a video that stays, in shares of its width and height.
            'crop' => 'nullable|array', 'crop.x' => 'required_with:crop|numeric|min:0|max:1', 'crop.y' => 'required_with:crop|numeric|min:0|max:1', 'crop.w' => 'required_with:crop|numeric|min:0.02|max:1', 'crop.h' => 'required_with:crop|numeric|min:0.02|max:1',
            'caption' => 'nullable|string|max:700', 'extras' => 'nullable|array',
            'sound' => 'nullable|array', 'sound.upload' => 'nullable|uuid', 'sound.track' => 'nullable|integer|exists:story_tracks,id', 'sound.seconds' => 'nullable|numeric|min:1|max:3600', 'sound.start' => 'required_with:sound|numeric|min:0|max:7200',
            'sound.volume' => 'required_with:sound|integer|min:0|max:100', 'sound.original' => 'required_with:sound|integer|min:0|max:100',
            // Two colours, or how the words look and where they stand (src/components/stories/words.ts).
            'background' => ['nullable', 'regex:/^(#[0-9a-f]{6},#[0-9a-f]{6}|T[0-5][0-2][0-2][0-9a-f]{6}\d{9}[0-7])$/i'],
        ] + $this->shareRules());
        abort_unless($can[$data['kind']], 403, 'You cannot post this kind of story.');
        ['extras' => $extras, 'mentions' => $mentions] = StoryExtras::clean($data['extras'] ?? null, $user);
        abort_if($data['kind'] === 'text' && trim($data['caption'] ?? '') === '' && !$extras, 422, 'Write something first.');
        $audience = $this->audience($can, $data['audience']);
        $hours = $this->hours($can, (int) $data['hours']);
        abort_if(Story::where('user_id', $user->id)->where('created_at', '>=', today())->count() >= $can['per_day'], 422, "You can post {$can['per_day']} stories a day.");

        $uploaded = function (string $upload) use ($user) {
            $part = StoryMedia::part($user->id, $upload);
            abort_unless(Storage::disk('local')->exists($part), 422, 'The upload was not found. Please try again.');
            return Storage::disk('local')->path($part);
        };
        $probe = null;
        $source = $data['kind'] === 'text' ? null : $uploaded($data['upload']);
        $sound = null; $length = (float) ($data['sound']['seconds'] ?? ($data['kind'] === 'video' ? 3600 : StoryMedia::SOUND_SECONDS));
        if (!empty($data['sound']['track'])) {
            // A copy: the song stays in the library when the story is done with it.
            $track = \App\Models\StoryTrack::findOrFail($data['sound']['track']);
            $song = \App\Support\StoryMusic::file($track);
            Storage::disk('local')->makeDirectory('stories/uploads');
            $sound = Storage::disk('local')->path('stories/uploads/'.$user->id.'-'.\Illuminate\Support\Str::uuid().'.part');
            abort_unless(copy($song, $sound), 507, 'Could not save the sound.');
            $extras = ($extras ?? []) + ['song' => $track->label()];
        } elseif (!empty($data['sound'])) $sound = $uploaded((string) ($data['sound']['upload'] ?? ''));
        if ($sound) StoryMedia::checkSound($sound);
        if ($data['kind'] === 'video') {
            $probe = StoryMedia::probe($source);
            abort_if($probe['duration_ms'] > $can['video_seconds'] * 1000 + 999, 422, "Videos can be up to {$can['video_seconds']} seconds.");
        }
        $story = Story::create([
            'user_id' => $user->id, 'kind' => $data['kind'], 'status' => $data['kind'] === 'text' ? 'ready' : 'preparing',
            'caption' => trim($data['caption'] ?? '') ?: null, 'background' => $data['kind'] === 'text' ? ($data['background'] ?? '#7c3aed,#db2777') : (str_starts_with($data['background'] ?? '', 'T') && trim($data['caption'] ?? '') !== '' ? $data['background'] : null),
            'duration_ms' => $probe['duration_ms'] ?? null, 'extras' => $extras, 'audience' => $audience, 'expires_at' => now()->addHours($hours),
        ]);
        try {
            foreach ($mentions as $id) DB::table('story_mentions')->insertOrIgnore(['story_id' => $story->id, 'user_id' => $id]);
            if ($sound && $data['kind'] !== 'video') {
                StoryMedia::saveSound($story, $sound, (float) $data['sound']['start'], $data['sound']['volume'] / 100, $length);
                @unlink($sound);
            }
            if ($data['kind'] === 'photo') {
                StoryMedia::savePhoto($story, $source);
                $story->update(['status' => 'ready']);
                @unlink($source);
            } elseif ($data['kind'] === 'video') {
                abort_unless(rename($source, StoryMedia::directory($story).'/original'), 507, 'Could not save the video.');
                $id = $story->id; $copy = $probe['copy']; $mix = null; $crop = isset($data['crop']) ? array_map('floatval', $data['crop']) : null;
                if ($sound) {
                    abort_unless(rename($sound, StoryMedia::directory($story).'/sound'), 507, 'Could not save the sound.');
                    $mix = ['start' => (float) $data['sound']['start'], 'music' => $data['sound']['volume'] / 100, 'original' => $probe['sound'] ? $data['sound']['original'] / 100 : null, 'seconds' => $probe['duration_ms'] / 1000, 'plays' => $length];
                }
                dispatch(fn () => StoryMedia::prepareVideo($id, $copy, $mix, $crop))->afterResponse();
            }
        } catch (\Throwable $error) {
            StoryMedia::forget($story->id);
            $story->delete();
            throw $error;
        }
        if ($story->status === 'ready') $this->tell($story);
        return response()->json(['id' => $story->id, 'status' => $story->status], 201);
    }

    public function update(Request $request, int $id)
    {
        [$story, $can] = $this->managed($request, $id);
        abort_if($story->expires_at->isPast(), 422, 'This story is in your archive. Share it again to change it.');
        $data = $request->validate(['caption' => 'sometimes|nullable|string|max:700', 'hidden' => 'sometimes|boolean',
            'hours' => 'sometimes|integer|min:1', 'audience' => 'sometimes|array'] + array_diff_key($this->shareRules(), ['hours' => 1, 'audience' => 1]));
        abort_if($story->kind === 'text' && array_key_exists('caption', $data) && trim($data['caption'] ?? '') === '' && !$story->extras, 422, 'Write something first.');
        if (array_key_exists('caption', $data)) $story->caption = trim($data['caption'] ?? '') ?: null;
        if (isset($data['hidden'])) $story->hidden = $data['hidden'];
        // Someone else's story keeps its author's audience and time unless a super admin changes them.
        if ($story->user_id === $request->user()->id || $request->user()->isSuperAdmin()) {
            if (isset($data['hours'])) $story->expires_at = now()->addHours($this->hours($can, (int) $data['hours']));
            if (isset($data['audience'])) $story->audience = $this->audience($can, $data['audience']);
        }
        $story->save();
        return response()->json(['ok' => true]);
    }

    public function destroy(Request $request, int $id)
    {
        [$story] = $this->managed($request, $id);
        // Copies that others added to their own story go with it.
        $copies = Story::where('source_story_id', $id)->pluck('id');
        Story::whereIn('id', $copies)->delete();
        foreach ($copies as $copy) StoryMedia::forget($copy);
        $story->delete();
        StoryMedia::forget($id);
        return response()->json(['ok' => true]);
    }

    /** Sent once when a story is left, with the time it was on screen. */
    public function view(Request $request, int $id)
    {
        $story = $this->visible($request, $id);
        $data = $request->validate(['watched_ms' => 'required|integer|min:0', 'finished' => 'required|boolean', 'again' => 'sometimes|boolean']);
        // Your own view is kept too: it only takes the colour off your circle and is never counted or listed.
        $row = $this->viewRow($story, $request->user());
        $row->update([
            'watched_ms' => DB::raw('watched_ms + '.min((int) $data['watched_ms'], 600_000)),
            // "again" is the rest of the same viewing, after the app was in the background.
            'plays' => DB::raw('plays + '.(empty($data['again']) ? 1 : 0)), 'last_seen_at' => now(),
        ] + ($data['finished'] ? ['finished' => true] : []));
        return response()->json(['ok' => true]);
    }

    public function react(Request $request, int $id)
    {
        $story = $this->visible($request, $id);
        abort_if($story->user_id === $request->user()->id || !StoryAccess::for($request->user())['react'], 403);
        $data = $request->validate(['emoji' => ['present', 'nullable', Rule::in(StoryAccess::general()['emojis'])]]);
        $row = $this->viewRow($story, $request->user());
        $first = $data['emoji'] !== null && !$row->value('emoji');
        $row->update(['emoji' => $data['emoji']]);
        if ($first) rescue(fn () => StoryNotice::like($story, $request->user()));
        return response()->json(['ok' => true]);
    }

    public function reply(Request $request, int $id)
    {
        $story = $this->visible($request, $id);
        abort_if($story->user_id === $request->user()->id || !StoryAccess::for($request->user())['reply'], 403);
        $data = $request->validate(['body' => 'required|string|max:1000']);
        $this->viewRow($story, $request->user());
        DB::table('story_replies')->insert(['story_id' => $story->id, 'user_id' => $request->user()->id, 'body' => trim($data['body']), 'created_at' => now()]);
        rescue(fn () => StoryNotice::reply($story, $request->user()));
        return response()->json(['ok' => true], 201);
    }

    /** A vote or an answer, once per sticker. Only the person who posted sees them. */
    public function answer(Request $request, int $id)
    {
        $user = $request->user();
        $story = $this->visible($request, $id);
        abort_if($story->user_id === $user->id, 403);
        $data = $request->validate(['sticker' => 'required|string|max:12', 'choice' => 'nullable|integer|min:0|max:3', 'body' => 'nullable|string|max:300']);
        $sticker = StoryExtras::sticker($story->extras, $data['sticker']);
        $poll = ($sticker['type'] ?? '') === 'poll';
        abort_unless($sticker && ($poll ? isset($data['choice'], $sticker['options'][$data['choice']]) : trim($data['body'] ?? '') !== ''), 422, 'Write an answer first.');
        $this->viewRow($story, $user);
        $new = DB::table('story_answers')->insertOrIgnore(['story_id' => $id, 'user_id' => $user->id, 'sticker' => $data['sticker'],
            'choice' => $poll ? $data['choice'] : null, 'body' => $poll ? null : trim($data['body']), 'created_at' => now()]);
        abort_unless($new, 409, 'You already answered.');
        if (!$poll) rescue(fn () => StoryNotice::answer($story, $user));
        return response()->json(['ok' => true], 201);
    }

    /** "Add to your story": someone who was mentioned copies the story to their own, with the first poster's name on it. */
    public function share(Request $request, int $id)
    {
        $can = $this->canPost($request);
        $user = $request->user();
        $story = $this->visible($request, $id);
        abort_unless($story->user_id !== $user->id && $story->mentioned->contains('id', $user->id), 403, 'Only people mentioned in a story can add it to their own.');
        abort_unless($can[$story->kind], 403, 'You cannot post this kind of story.');
        abort_if(Story::live()->where('user_id', $user->id)->where('source_story_id', $id)->exists(), 422, 'This is already in your story.');
        abort_if(Story::where('user_id', $user->id)->where('created_at', '>=', today())->count() >= $can['per_day'], 422, "You can post {$can['per_day']} stories a day.");
        // Votes and questions belong to the first story; the rest is shown as it was.
        $extras = $story->extras ?? [];
        $extras['stickers'] = array_values(array_filter($extras['stickers'] ?? [], fn ($sticker) => !in_array($sticker['type'], ['poll', 'question'])));
        $copy = $this->copy($story, $user, $can, array_filter($extras) + ['from' => ['id' => $story->user_id, 'name' => $story->user->name]], $id);
        return response()->json(['id' => $copy->id], 201);
    }

    /** "Share again": a new story made from one in the archive. */
    public function repost(Request $request, int $id)
    {
        $can = $this->canPost($request);
        $user = $request->user();
        $story = $this->visible($request, $id);
        abort_unless($story->user_id === $user->id && $story->status === 'ready' && $story->expires_at->isPast(), 403);
        abort_unless($can[$story->kind], 403, 'You cannot post this kind of story.');
        abort_if(Story::where('user_id', $user->id)->where('created_at', '>=', today())->count() >= $can['per_day'], 422, "You can post {$can['per_day']} stories a day.");
        $copy = $this->copy($story, $user, $can, $story->extras);
        foreach (StoryExtras::people($user)->whereIn('id', $story->mentioned->pluck('id'))->pluck('id') as $person) DB::table('story_mentions')->insertOrIgnore(['story_id' => $copy->id, 'user_id' => $person]);
        $this->tell($copy);
        return response()->json(['id' => $copy->id], 201);
    }

    /** A new story with its own files, shared the usual way for this person. */
    private function copy(Story $story, User $user, array $can, ?array $extras, ?int $source = null): Story
    {
        $audience = $this->audience($can, array_fill_keys(array_intersect($can['share_default'], empty($story->audience['clients']) ? ['team'] : ['team', 'clients']), true));
        $hours = in_array(24, $can['hours']) ? 24 : (int) (max($can['hours'] ?: [24]));
        $copy = Story::create(['user_id' => $user->id, 'kind' => $story->kind, 'status' => 'preparing', 'caption' => $story->caption, 'background' => $story->background, 'duration_ms' => $story->duration_ms,
            'extras' => $extras, 'source_story_id' => $source, 'audience' => $audience, 'expires_at' => now()->addHours($hours)]);
        try {
            $disk = Storage::disk('local');
            $ready = ['status' => 'ready'];
            foreach (['media', 'poster', 'audio'] as $part) {
                if (!$story->$part) continue;
                $ready[$part] = "stories/{$copy->id}/".basename($story->$part);
                abort_unless($disk->copy($story->$part, $ready[$part]), 507, 'Could not add the story.');
            }
            $copy->update($ready);
        } catch (\Throwable $error) {
            StoryMedia::forget($copy->id);
            $copy->delete();
            throw $error;
        }
        return $copy;
    }

    /** Who watched, and the replies. Only for the person who posted, not even for super admins. */
    public function seen(Request $request, int $id)
    {
        $user = $request->user();
        $story = $this->visible($request, $id);
        abort_unless($story->user_id === $user->id, 403);
        $showViewers = StoryAccess::for($user)['seen'];
        $time = fn ($value) => \Carbon\Carbon::parse($value)->toIso8601String();
        $viewers = $showViewers ? DB::table('story_views')->where('story_id', $id)->where('user_id', '!=', $user->id)->orderByDesc('last_seen_at')->get() : collect();
        $replies = DB::table('story_replies')->where('story_id', $id)->orderBy('id')->get();
        $answers = DB::table('story_answers')->where('story_id', $id)->orderBy('id')->get();
        $people = User::whereIn('id', $viewers->pluck('user_id')->merge($replies->pluck('user_id'))->merge($answers->pluck('user_id'))->unique())->get(['id', 'name', 'avatar'])->keyBy('id');
        $person = fn ($row) => ['id' => $row->user_id, 'name' => $people[$row->user_id]->name ?? '', 'avatar' => $people[$row->user_id]->avatar_url ?? null];
        // Only when something is new: every saved change makes all open apps load the stories again.
        if ($replies->contains('read_at', null)) DB::table('story_replies')->where('story_id', $id)->whereNull('read_at')->update(['read_at' => now()]);
        return response()->json([
            'viewers' => $viewers->map(fn ($row) => $person($row) + ['at' => $time($row->last_seen_at), 'emoji' => $row->emoji]),
            'replies' => $replies->map(fn ($row) => $person($row) + ['key' => $row->id, 'body' => $row->body, 'at' => $time($row->created_at)]),
            'answers' => $answers->map(fn ($row) => $person($row) + ['key' => $row->id, 'sticker' => $row->sticker, 'choice' => $row->choice === null ? null : (int) $row->choice, 'body' => $row->body, 'at' => $time($row->created_at)]),
        ])->header('Cache-Control', 'no-store, private');
    }

    public function media(Request $request, int $id)
    {
        return $this->file($this->visible($request, $id), 'media');
    }

    public function audio(Request $request, int $id)
    {
        return $this->file($this->visible($request, $id), 'audio');
    }

    public function poster(Request $request, int $id)
    {
        return $this->file($this->visible($request, $id), 'poster');
    }

    /** A video you can watch, with its words and stickers, to keep. The browser sends them as one see-through picture; everyone gets a copy of their own. */
    public function makeFilm(Request $request, int $id)
    {
        $story = $this->visible($request, $id); $me = $request->user()->id;
        abort_unless($story->kind === 'video' && $story->status === 'ready' && $story->media, 422, 'This video cannot be saved.');
        $request->validate(['overlay' => 'required|file|max:8192']);
        $info = @getimagesize($request->file('overlay')->getPathname());
        abort_unless($info && $info[2] === IMAGETYPE_PNG && $info[0] === 1080 && $info[1] === 1920, 422, 'The stickers could not be read.');
        // One at a time for each person: making a video is heavy work.
        abort_unless(\Illuminate\Support\Facades\Cache::add('story-film-busy:'.$me, $story->id, 300), 409, 'Another video is being made. Please wait a moment.');
        \Illuminate\Support\Facades\Cache::put("story-film:{$story->id}:{$me}", 'making', 600);
        $request->file('overlay')->move(StoryMedia::directory($story), "film-{$me}.png");
        dispatch(fn () => StoryMedia::makeFilm($id, $me))->afterResponse();
        return response()->json(['status' => 'making'], 202);
    }

    public function film(Request $request, int $id)
    {
        $story = $this->visible($request, $id); $me = $request->user()->id;
        $status = \Illuminate\Support\Facades\Cache::get("story-film:{$story->id}:{$me}");
        if ($status === 'making') return response()->json(['status' => 'making'], 202);
        abort_unless($status === 'ready' && Storage::disk('local')->exists("stories/{$story->id}/film-{$me}.mp4"), 422, 'The video could not be made. Please try again.');
        return response()->file(Storage::disk('local')->path("stories/{$story->id}/film-{$me}.mp4"), ['Content-Type' => 'video/mp4', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }

    private function file(Story $story, string $column)
    {
        $path = $story->$column;
        abort_unless($path && Storage::disk('local')->exists($path), 404);
        $mime = ['mp4' => 'video/mp4', 'm4a' => 'audio/mp4', 'webp' => 'image/webp', 'jpg' => 'image/jpeg'][pathinfo($path, PATHINFO_EXTENSION)];
        // The gateway only needs to know that this person may watch, and which file. It sends the file itself.
        if (request()->header('X-Viola-Story-File') === '1') return response('', 200, ['Content-Type' => $mime, 'X-Viola-Story-File' => $path, 'Cache-Control' => 'private, no-store']);
        // BinaryFileResponse answers Range requests, which iPhones need to play video.
        return response()->file(Storage::disk('local')->path($path), ['Content-Type' => $mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, max-age=3600']);
    }

    private function canPost(Request $request): array
    {
        $can = StoryAccess::for($request->user());
        abort_unless($can['post'], 403, 'You cannot post stories.');
        return $can;
    }

    private function visible(Request $request, int $id): Story
    {
        $user = $request->user()->loadMissing('roles');
        $story = Story::with(['user.roles', 'mentioned'])->find($id);
        // The same answer for "gone" and "not yours", so ids tell nothing.
        abort_unless($story && StoryAccess::canSee($user, StoryAccess::for($user), StoryAccess::general(), $story), 404, 'This story is no longer available.');
        return $story;
    }

    /** @return array{Story, array} */
    private function managed(Request $request, int $id): array
    {
        $story = $this->visible($request, $id);
        $can = StoryAccess::for($request->user());
        abort_unless($story->user_id === $request->user()->id || $can['manage'], 403);
        return [$story, $can];
    }

    private function viewRow(Story $story, User $user)
    {
        DB::table('story_views')->insertOrIgnore(['story_id' => $story->id, 'user_id' => $user->id, 'first_seen_at' => now(), 'last_seen_at' => now()]);
        return DB::table('story_views')->where('story_id', $story->id)->where('user_id', $user->id);
    }

    private function shareRules(): array
    {
        return ['hours' => 'required|integer|min:1', 'audience' => 'required|array', 'audience.team' => 'sometimes|boolean', 'audience.clients' => 'sometimes|boolean',
            'audience.roles' => 'sometimes|array|max:100', 'audience.roles.*' => 'integer', 'audience.users' => 'sometimes|array|max:500', 'audience.users.*' => 'integer'];
    }

    private function audience(array $can, array $wanted): array
    {
        $audience = StoryAccess::audience($can, $wanted);
        abort_unless($audience, 422, 'Choose who can see this story.');
        return $audience;
    }

    private function hours(array $can, int $hours): int
    {
        $max = StoryAccess::general()['max_hours'];
        abort_unless(in_array($hours, $can['hours']) || ($can['custom_hours'] && $hours <= $max), 422, 'This time is not allowed for you.');
        return $hours;
    }
}
