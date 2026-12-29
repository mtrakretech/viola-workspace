<?php

namespace App\Http\Controllers;

use App\Models\StoryTrack;
use App\Support\StoryAccess;
use App\Support\StoryMedia;
use App\Support\StoryMusic;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class StoryMusicController extends Controller
{
    private function poster(Request $request)
    {
        $user = $request->user();
        abort_unless(StoryAccess::for($user)['post'], 403);
        return $user;
    }

    private function admin(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active && $user->isSuperAdmin(), 403);
        return $user;
    }

    /** The songs that were uploaded here. */
    public function own(Request $request)
    {
        $user = $this->admin($request);
        $tracks = StoryTrack::where('audio_url', StoryMusic::OWN)->orderByDesc('id')->get();
        $lists = $tracks->pluck('genres', 'id');
        return response()->json(['lists' => StoryMusic::OWN_LISTS, 'songs' => array_map(fn ($song) => $song + ['list' => $lists[$song['id']]], StoryMusic::present($tracks, $user))])->header('Cache-Control', 'no-store, private');
    }

    /** The sound file came before, in parts, through stories/upload. */
    public function add(Request $request)
    {
        $user = $this->admin($request);
        $data = $request->validate([
            'upload' => 'required|uuid', 'title' => 'required|string|max:200', 'artist' => 'required|string|max:200', 'list' => ['required', Rule::in(StoryMusic::OWN_LISTS)],
            'allowed' => 'accepted', 'cover' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:8192',
        ], ['allowed.accepted' => 'Confirm that Viola may use this song.']);
        $disk = Storage::disk('local');
        $part = StoryMedia::part($user->id, $data['upload']);
        abort_unless($disk->exists($part), 422, 'The upload was not found. Please try again.');
        try {
            StoryMusic::add($disk->path($part), $data, $request->file('cover')?->getPathname());
        } finally {
            $disk->delete($part);
        }
        return $this->own($request)->setStatusCode(201);
    }

    public function remove(Request $request, StoryTrack $track)
    {
        $this->admin($request);
        abort_unless(StoryMusic::isOwn($track), 422, 'Only songs that were added here can be removed.');
        StoryMusic::remove($track);
        return $this->own($request);
    }

    public function index(Request $request)
    {
        $user = $this->poster($request);
        $data = $request->validate(['q' => 'nullable|string|max:80', 'online' => 'nullable|boolean', 'saved' => 'nullable|boolean']);
        if (!empty($data['saved'])) {
            $tracks = StoryTrack::join('story_track_favorites as f', 'f.story_track_id', '=', 'story_tracks.id')->where('f.user_id', $user->id)->orderByDesc('f.created_at')->limit(200)->get('story_tracks.*');
        } else {
            $words = trim($data['q'] ?? '');
            abort_if(mb_strlen($words) < 2, 422, 'Type at least two letters.');
            $tracks = StoryMusic::search($words, !empty($data['online']));
        }
        return response()->json(['tracks' => StoryMusic::present($tracks, $user), 'limited' => StoryMusic::busy()])->header('Cache-Control', 'no-store, private');
    }

    public function favorite(Request $request, StoryTrack $track)
    {
        $user = $this->poster($request);
        $data = $request->validate(['saved' => 'required|boolean']);
        $row = ['user_id' => $user->id, 'story_track_id' => $track->id];
        if ($data['saved']) DB::table('story_track_favorites')->insertOrIgnore($row + ['created_at' => now()]);
        else DB::table('story_track_favorites')->where($row)->delete();
        return response()->json(['saved' => (bool) $data['saved']]);
    }

    /** Brings the chosen song to this server, so posting is quick, and answers with its sound wave. */
    public function prepare(Request $request, StoryTrack $track)
    {
        $this->poster($request);
        return response()->json(['wave' => StoryMusic::wave($track)]);
    }

    /** While listening through the list the song comes straight from its source; a chosen one comes from here. */
    public function play(Request $request, StoryTrack $track)
    {
        $this->poster($request);
        if (!StoryMusic::saved($track)) return redirect()->away($track->audio_url)->withHeaders(['Cache-Control' => 'no-store', 'Referrer-Policy' => 'no-referrer']);
        return response()->file(StoryMusic::file($track), ['Content-Type' => StoryMusic::isOwn($track) ? 'audio/mp4' : 'audio/mpeg', 'Cache-Control' => 'private, max-age=3600']);
    }

    public function cover(StoryTrack $track)
    {
        return response()->file(StoryMusic::cover($track), ['Cache-Control' => 'private, max-age=2592000', 'X-Content-Type-Options' => 'nosniff']);
    }
}
