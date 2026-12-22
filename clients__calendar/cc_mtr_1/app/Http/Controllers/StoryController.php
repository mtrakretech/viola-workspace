<?php

namespace App\Http\Controllers;

use App\Models\Story;
use App\Models\User;
use App\Support\StoryAccess;
use App\Support\StoryMedia;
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

    public function upload(Request $request)
    {
        $can = $this->canPost($request);
        $data = $request->validate([
            'upload' => 'required|uuid', 'kind' => ['required', Rule::in(['photo', 'video'])],
            'offset' => 'required|integer|min:0', 'size' => 'required|integer|min:1', 'file' => 'required|file|max:'.self::CHUNK_KB,
        ]);
        abort_unless($can[$data['kind']], 403);
        $limit = $data['kind'] === 'photo' ? 30 : $can['video_mb'];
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
            'caption' => 'required_if:kind,text|nullable|string|max:700',
            // Two colours, or how the words look and where they stand (src/components/stories/words.ts).
            'background' => ['nullable', 'regex:/^(#[0-9a-f]{6},#[0-9a-f]{6}|T[0-5][0-2][0-2][0-9a-f]{6}\d{9}[0-7])$/i'],
        ] + $this->shareRules());
        abort_unless($can[$data['kind']], 403, 'You cannot post this kind of story.');
        $audience = $this->audience($can, $data['audience']);
        $hours = $this->hours($can, (int) $data['hours']);
        abort_if(Story::where('user_id', $user->id)->where('created_at', '>=', today())->count() >= $can['per_day'], 422, "You can post {$can['per_day']} stories a day.");

        $source = null; $probe = null;
        if ($data['kind'] !== 'text') {
            $part = StoryMedia::part($user->id, $data['upload']);
            abort_unless(Storage::disk('local')->exists($part), 422, 'The upload was not found. Please try again.');
            $source = Storage::disk('local')->path($part);
        }
        if ($data['kind'] === 'video') {
            $probe = StoryMedia::probe($source);
            abort_if($probe['duration_ms'] > $can['video_seconds'] * 1000 + 999, 422, "Videos can be up to {$can['video_seconds']} seconds.");
        }
        $story = Story::create([
            'user_id' => $user->id, 'kind' => $data['kind'], 'status' => $data['kind'] === 'text' ? 'ready' : 'preparing',
            'caption' => trim($data['caption'] ?? '') ?: null, 'background' => $data['kind'] === 'text' ? ($data['background'] ?? '#7c3aed,#db2777') : (str_starts_with($data['background'] ?? '', 'T') && trim($data['caption'] ?? '') !== '' ? $data['background'] : null),
            'duration_ms' => $probe['duration_ms'] ?? null, 'audience' => $audience, 'expires_at' => now()->addHours($hours),
        ]);
        try {
            if ($data['kind'] === 'photo') {
                StoryMedia::savePhoto($story, $source);
                $story->update(['status' => 'ready']);
                @unlink($source);
            } elseif ($data['kind'] === 'video') {
                abort_unless(rename($source, StoryMedia::directory($story).'/original'), 507, 'Could not save the video.');
                $id = $story->id; $copy = $probe['copy'];
                dispatch(fn () => StoryMedia::prepareVideo($id, $copy))->afterResponse();
            }
        } catch (\Throwable $error) {
            StoryMedia::forget($story->id);
            $story->delete();
            throw $error;
        }
        return response()->json(['id' => $story->id, 'status' => $story->status], 201);
    }

    public function update(Request $request, int $id)
    {
        [$story, $can] = $this->managed($request, $id);
        $data = $request->validate(['caption' => 'sometimes|nullable|string|max:700', 'hidden' => 'sometimes|boolean',
            'hours' => 'sometimes|integer|min:1', 'audience' => 'sometimes|array'] + array_diff_key($this->shareRules(), ['hours' => 1, 'audience' => 1]));
        abort_if($story->kind === 'text' && array_key_exists('caption', $data) && trim($data['caption'] ?? '') === '', 422, 'Write something first.');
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
        $story->delete();
        StoryMedia::forget($id);
        return response()->json(['ok' => true]);
    }

    /** Sent once when a story is left, with the time it was on screen. */
    public function view(Request $request, int $id)
    {
        $story = $this->visible($request, $id);
        $data = $request->validate(['watched_ms' => 'required|integer|min:0', 'finished' => 'required|boolean', 'again' => 'sometimes|boolean']);
        if ($story->user_id === $request->user()->id) return response()->json(['ok' => true]);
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
        $this->viewRow($story, $request->user())->update(['emoji' => $data['emoji']]);
        return response()->json(['ok' => true]);
    }

    public function reply(Request $request, int $id)
    {
        $story = $this->visible($request, $id);
        abort_if($story->user_id === $request->user()->id || !StoryAccess::for($request->user())['reply'], 403);
        $data = $request->validate(['body' => 'required|string|max:1000']);
        $this->viewRow($story, $request->user());
        DB::table('story_replies')->insert(['story_id' => $story->id, 'user_id' => $request->user()->id, 'body' => trim($data['body']), 'created_at' => now()]);
        return response()->json(['ok' => true], 201);
    }

    /** Who watched. Replies are included only for the story's owner, not even for super admins. */
    public function seen(Request $request, int $id)
    {
        $user = $request->user();
        $story = $this->visible($request, $id);
        $mine = $story->user_id === $user->id;
        abort_unless($user->isSuperAdmin() || $mine, 403);
        $showViewers = $user->isSuperAdmin() || StoryAccess::for($user)['seen'];
        $time = fn ($value) => \Carbon\Carbon::parse($value)->toIso8601String();
        $viewers = $showViewers ? DB::table('story_views')->where('story_id', $id)->orderByDesc('last_seen_at')->get() : collect();
        $replies = $mine ? DB::table('story_replies')->where('story_id', $id)->orderBy('id')->get() : collect();
        $people = User::whereIn('id', $viewers->pluck('user_id')->merge($replies->pluck('user_id'))->unique())->get(['id', 'name', 'avatar'])->keyBy('id');
        $person = fn ($row) => ['id' => $row->user_id, 'name' => $people[$row->user_id]->name ?? '', 'avatar' => $people[$row->user_id]->avatar_url ?? null];
        if ($mine) DB::table('story_replies')->where('story_id', $id)->whereNull('read_at')->update(['read_at' => now()]);
        return response()->json([
            'viewers' => $viewers->map(fn ($row) => $person($row) + ['first' => $time($row->first_seen_at), 'last' => $time($row->last_seen_at),
                'watched_ms' => (int) $row->watched_ms, 'plays' => (int) $row->plays, 'finished' => (bool) $row->finished, 'emoji' => $row->emoji]),
            'replies' => $replies->map(fn ($row) => $person($row) + ['key' => $row->id, 'body' => $row->body, 'at' => $time($row->created_at)]),
        ])->header('Cache-Control', 'no-store, private');
    }

    public function media(Request $request, int $id)
    {
        return $this->file($this->visible($request, $id), 'media');
    }

    public function poster(Request $request, int $id)
    {
        return $this->file($this->visible($request, $id), 'poster');
    }

    private function file(Story $story, string $column)
    {
        $path = $story->$column;
        abort_unless($path && Storage::disk('local')->exists($path), 404);
        $mime = ['mp4' => 'video/mp4', 'webp' => 'image/webp', 'jpg' => 'image/jpeg'][pathinfo($path, PATHINFO_EXTENSION)];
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
        $story = Story::with('user.roles')->find($id);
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
