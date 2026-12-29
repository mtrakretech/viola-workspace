<?php

namespace App\Support;

use App\Models\StoryTrack;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Free songs for stories, from Openverse (Jamendo's catalogue). Only CC BY, CC0 and public domain songs are used:
 * they may be cut, put under a video and used by a business, as long as the artist is named. The viewer names them.
 * Without a key Openverse allows about ten searches a day, so answers are kept and the saved library is searched too.
 *
 * Own songs are uploaded by a super admin, for example Kurdish ones, which Openverse does not have. Their files live in
 * story-songs/, outside of story-music/, because they cannot be fetched again: prune() must never see them.
 */
final class StoryMusic
{
    private const API = 'https://api.openverse.org/v1/';
    private const LICENSES = ['by' => 'CC BY', 'cc0' => 'CC0', 'pdm' => 'Public domain'];
    private const FRESH_DAYS = 14;
    /** Stands in audio_url (and cover_url) of a song that was uploaded here. */
    public const OWN = 'own:';
    /** Lists an own song can stand in. The first one holds only own songs, so nothing is searched online for it. */
    public const OWN_LISTS = ['Kurdish', 'Chill', 'Lofi', 'Cozy', 'Acoustic', 'Pop', 'Oriental', 'Happy', 'Dance', 'Ambient', 'Midnight', 'Cinematic', 'Hip hop'];

    /** @return Collection<int, StoryTrack> */
    public static function search(string $words, bool $online): Collection
    {
        $words = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $words)));
        $key = 'story-music:'.md5($words);
        $known = Cache::get($key);
        if ($online && $words !== mb_strtolower(self::OWN_LISTS[0]) && (!$known || $known['at'] < now()->subDays(self::FRESH_DAYS)->timestamp) && ($ids = self::fetch($words)) !== null) {
            $known = ['at' => now()->timestamp, 'ids' => $ids];
            Cache::forever($key, $known);
        }
        $like = '%'.addcslashes($words, '%_\\').'%';
        $found = StoryTrack::whereIn('id', $known['ids'] ?? [])->get()->sortBy(fn ($track) => array_search($track->id, $known['ids']))->values();
        $fits = fn ($query) => $query->where('title', 'like', $like)->orWhere('artist', 'like', $like)->orWhere('genres', 'like', $like);
        $own = StoryTrack::where('audio_url', self::OWN)->where($fits)->orderByDesc('id')->limit(200)->get();
        return $own->concat($found)->concat(StoryTrack::whereNotIn('id', $found->pluck('id'))->where('audio_url', '!=', self::OWN)->where($fits)->orderBy('title')->limit(40)->get());
    }

    public static function busy(): bool
    {
        return Cache::has('story-music:wait');
    }

    /** @return int[]|null null when the service cannot answer now */
    private static function fetch(string $words): ?array
    {
        if (self::busy()) return null;
        try {
            $answer = self::client()->timeout(12)->get(self::API.'audio/', ['q' => $words, 'source' => 'jamendo', 'license' => implode(',', array_keys(self::LICENSES)), 'page_size' => 20]);
            if ($answer->status() === 429) Cache::put('story-music:wait', true, min(3600, max(60, (int) $answer->header('Retry-After') ?: 3600)));
            if (!$answer->successful()) return null;
        } catch (\Throwable $error) {
            report($error);
            return null;
        }
        $ids = [];
        foreach ($answer->json('results') ?? [] as $song) {
            $seconds = intdiv((int) ($song['duration'] ?? 0), 1000);
            if (!isset(self::LICENSES[$song['license'] ?? '']) || ($song['mature'] ?? false) || $seconds < 10 || $seconds > 900 || !self::allowed($song['url'] ?? '')) continue;
            $web = fn ($url) => is_string($url) && preg_match('~^https?://~i', $url) ? mb_substr($url, 0, 300) : '';
            $ids[] = StoryTrack::updateOrCreate(['source_id' => $song['id']], [
                'title' => mb_substr(trim($song['title'] ?? '') ?: 'Untitled', 0, 200), 'artist' => mb_substr(trim($song['creator'] ?? '') ?: 'Unknown artist', 0, 200), 'seconds' => $seconds,
                'genres' => mb_substr(implode(' ', $song['genres'] ?? []), 0, 200), 'audio_url' => $song['url'], 'cover_url' => str_starts_with($song['thumbnail'] ?? '', self::API) ? $song['thumbnail'] : null,
                'page_url' => $web($song['foreign_landing_url'] ?? ''), 'license' => trim(self::LICENSES[$song['license']].' '.($song['license'] === 'by' ? $song['license_version'] ?? '' : '')), 'license_url' => $web($song['license_url'] ?? ''),
            ])->id;
        }
        return array_values(array_unique($ids));
    }

    private static function client()
    {
        $request = Http::acceptJson()->withUserAgent('Mozilla/5.0 (compatible; music-search/1.0)')->connectTimeout(5);
        ['id' => $id, 'secret' => $secret] = config('services.openverse');
        if (!$id || !$secret) return $request;
        $token = Cache::get('story-music:token');
        if (!$token) {
            $answer = Http::asForm()->timeout(10)->post(self::API.'auth_tokens/token/', ['grant_type' => 'client_credentials', 'client_id' => $id, 'client_secret' => $secret])->throw();
            $token = $answer->json('access_token');
            Cache::put('story-music:token', $token, max(60, (int) $answer->json('expires_in') - 300));
        }
        return $request->withToken($token);
    }

    private static function allowed(string $url): bool
    {
        $parts = parse_url($url);
        return ($parts['scheme'] ?? '') === 'https' && (bool) preg_match('/(^|\.)jamendo\.com$/i', $parts['host'] ?? '');
    }

    public static function isOwn(StoryTrack $track): bool
    {
        return $track->audio_url === self::OWN;
    }

    private static function ownPath(StoryTrack $track, string $type): string
    {
        return "story-songs/{$track->id}.{$type}";
    }

    /** Takes an uploaded sound file and, when there is one, its picture. Hidden data of both files is left out. */
    public static function add(string $source, array $about, ?string $picture): StoryTrack
    {
        StoryMedia::checkSound($source);
        $disk = Storage::disk('local');
        $disk->makeDirectory('story-songs');
        $track = StoryTrack::create(['source_id' => (string) Str::uuid(), 'title' => $about['title'], 'artist' => $about['artist'], 'genres' => $about['list'], 'seconds' => 0,
            'audio_url' => self::OWN, 'cover_url' => $picture ? self::OWN : null, 'page_url' => '', 'license' => 'Used with permission', 'license_url' => '']);
        try {
            $seconds = StoryMedia::saveSong($source, $disk->path(self::ownPath($track, 'm4a')));
            if ($picture) StoryMedia::saveCover($picture, $disk->path(self::ownPath($track, 'webp')));
            $track->update(['seconds' => $seconds]);
        } catch (\Throwable $error) {
            self::remove($track);
            throw $error;
        }
        return $track;
    }

    /** Stories that use the song keep their own copy of the sound. */
    public static function remove(StoryTrack $track): void
    {
        Storage::disk('local')->delete([self::ownPath($track, 'm4a'), self::ownPath($track, 'webp')]);
        $track->delete();
    }

    /** The song on this server, fetched once. Unused ones are removed after a month. */
    public static function file(StoryTrack $track): string
    {
        if (self::isOwn($track)) {
            abort_unless(self::saved($track), 404, 'This song is gone. Try another one.');
            return Storage::disk('local')->path(self::ownPath($track, 'm4a'));
        }
        return self::keep("story-music/{$track->id}.mp3", $track->audio_url, self::allowed($track->audio_url), StoryMedia::SOUND_MB, 'audio/', 'This song cannot be loaded now. Try another one.');
    }

    public static function wave(StoryTrack $track): array
    {
        $file = self::file($track); $cache = Cache::store('file'); $key = 'story-wave:'.$track->id;
        if ($known = $cache->get($key)) return $known;
        // Only a drawing: the song can be used without it.
        $wave = rescue(fn () => StoryMedia::wave($file), []);
        if ($wave) $cache->put($key, $wave, now()->addDays(30));
        return $wave;
    }

    public static function saved(StoryTrack $track): bool
    {
        return Storage::disk('local')->exists(self::isOwn($track) ? self::ownPath($track, 'm4a') : "story-music/{$track->id}.mp3");
    }

    public static function cover(StoryTrack $track): string
    {
        abort_unless($track->cover_url, 404);
        if (self::isOwn($track)) {
            abort_unless(Storage::disk('local')->exists(self::ownPath($track, 'webp')), 404);
            return Storage::disk('local')->path(self::ownPath($track, 'webp'));
        }
        return self::keep("story-music/{$track->id}.jpg", $track->cover_url, str_starts_with($track->cover_url, self::API), 3, 'image/', 'No picture.');
    }

    private static function keep(string $path, string $url, bool $allowed, int $megabytes, string $type, string $problem): string
    {
        $disk = Storage::disk('local');
        $target = $disk->path($path);
        if ($disk->exists($path)) { @touch($target); return $target; }
        abort_unless($allowed, 422, $problem);
        $disk->makeDirectory('story-music');
        $part = $target.'.'.bin2hex(random_bytes(4)).'.part';
        try {
            $limit = $megabytes * 1048576;
            $answer = Http::withUserAgent('Mozilla/5.0 (compatible; music-search/1.0)')->connectTimeout(5)->timeout(45)
                ->withOptions(['allow_redirects' => false, 'sink' => $part, 'progress' => function ($total, $done) use ($limit) { if ($total > $limit || $done > $limit) throw new \RuntimeException('File too large.'); }])->get($url);
            // Tests answer without writing the file.
            if (!is_file($part) || !filesize($part)) file_put_contents($part, $answer->body());
            abort_unless($answer->status() === 200 && str_starts_with(strtolower($answer->header('Content-Type')), $type) && filesize($part) > 0, 502, $problem);
            rename($part, $target);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $error) {
            throw $error;
        } catch (\Throwable) {
            abort(502, $problem);
        } finally {
            if (is_file($part)) unlink($part);
        }
        return $target;
    }

    public static function prune(): void
    {
        $disk = Storage::disk('local');
        foreach ($disk->files('story-music') as $file) if ($disk->lastModified($file) < now()->subDays(str_ends_with($file, '.part') ? 1 : 30)->timestamp) $disk->delete($file);
    }

    private static function image(StoryTrack $track): ?string
    {
        if (!$track->cover_url || !self::isOwn($track)) return $track->cover_url;
        return preg_replace('#/storage$#', '', (string) config('filesystems.disks.public.url'))."/workspace/stories/music/{$track->id}/cover";
    }

    /** @param Collection<int, StoryTrack> $tracks */
    public static function present(Collection $tracks, User $user): array
    {
        $saved = DB::table('story_track_favorites')->where('user_id', $user->id)->pluck('story_track_id')->flip();
        return $tracks->map(fn (StoryTrack $track) => $track->label() + ['seconds' => $track->seconds, 'image' => self::image($track), 'saved' => $saved->has($track->id)])->values()->all();
    }
}
