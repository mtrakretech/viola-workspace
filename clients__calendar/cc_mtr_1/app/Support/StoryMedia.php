<?php

namespace App\Support;

use App\Models\Story;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Process;

/** Story files live in private storage: stories/<id>/. Photos and videos lose their hidden data (location, device). */
final class StoryMedia
{
    public const PHOTO_SIDE = 1920;
    public const POSTER_SIDE = 480;
    /** Phones record at 10 to 20 Mbit/s: too heavy for a slow connection, so such videos are made smaller. */
    public const VIDEO_BITRATE = 2_500_000;
    /** How long a photo with a song stays when nothing else was chosen, and at most. */
    public const SOUND_SECONDS = 15;
    public const SOUND_MAX = 30;
    public const SOUND_MB = 20;

    public static function part(int $userId, string $upload): string
    {
        return "stories/uploads/{$userId}-{$upload}.part";
    }

    public static function savePhoto(Story $story, string $source): void
    {
        $info = @getimagesize($source);
        $create = match ($info[2] ?? null) { IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp', default => null };
        abort_unless($create, 422, 'Use a JPG, PNG or WebP photo.');
        $limit = ini_parse_quantity((string) ini_get('memory_limit'));
        abort_if($info[0] * $info[1] > 60_000_000 || ($limit > 0 && $info[0] * $info[1] * 5 > $limit * 0.7), 422, 'This photo is too large.');
        $image = @$create($source);
        abort_unless($image, 422, 'This photo could not be read.');
        if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
            $angle = [3 => 180, 6 => -90, 8 => 90][@exif_read_data($source)['Orientation'] ?? 1] ?? 0;
            if ($angle && ($rotated = imagerotate($image, $angle, 0))) $image = $rotated;
        }
        $dir = self::directory($story);
        self::webp($image, self::PHOTO_SIDE, $dir.'/media.webp');
        self::webp($image, self::POSTER_SIDE, $dir.'/poster.webp');
        $story->update(['media' => "stories/{$story->id}/media.webp", 'poster' => "stories/{$story->id}/poster.webp"]);
    }

    private static function webp($image, int $side, string $target): void
    {
        $scale = min(1, $side / max(imagesx($image), imagesy($image)));
        $width = max(1, (int) round(imagesx($image) * $scale));
        $height = max(1, (int) round(imagesy($image) * $scale));
        $small = imagecreatetruecolor($width, $height);
        imagealphablending($small, false);
        imagesavealpha($small, true);
        imagecopyresampled($small, $image, 0, 0, 0, 0, $width, $height, imagesx($image), imagesy($image));
        abort_unless(imagewebp($small, $target, 84) && filesize($target) > 0, 507, 'Could not save the photo.');
    }

    private static function tool(string $name): string
    {
        $tools = config('services.client_assets.video_tools');
        abort_unless(is_string($tools) && is_executable("{$tools}/{$name}"), 503, 'Video stories are not available right now.');
        return "{$tools}/{$name}";
    }

    /** @return array{duration_ms: int, sound: bool, copy: bool} */
    public static function probe(string $source): array
    {
        self::tool('ffmpeg');
        $probe = new Process([self::tool('ffprobe'), '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,pix_fmt,width,height:format=format_name,duration', '-of', 'json', $source]);
        $probe->setTimeout(15);
        $probe->run();
        $data = json_decode($probe->getOutput(), true);
        $streams = collect($data['streams'] ?? []);
        $video = $streams->firstWhere('codec_type', 'video');
        $audio = $streams->firstWhere('codec_type', 'audio');
        $duration = (float) ($data['format']['duration'] ?? 0);
        // Only real video containers: a playlist or image must never reach the converter.
        $container = array_intersect(explode(',', $data['format']['format_name'] ?? ''), ['mp4', 'mov', 'webm', 'matroska', '3gp']);
        abort_unless($probe->isSuccessful() && $video && $container && $duration > 0, 422, 'This video could not be read.');
        return [
            'duration_ms' => (int) round($duration * 1000), 'sound' => (bool) $audio,
            'copy' => $video['codec_name'] === 'h264' && ($video['pix_fmt'] ?? '') === 'yuv420p' && max($video['width'], $video['height']) <= 1920
                && filesize($source) * 8 / $duration <= self::VIDEO_BITRATE * 1.4
                && (!$audio || $audio['codec_name'] === 'aac') && in_array('mp4', $container, true),
        ];
    }

    /** Refuses anything that is not a real sound file, before the converter sees it. */
    public static function checkSound(string $source): void
    {
        $probe = new Process([self::tool('ffprobe'), '-v', 'error', '-show_entries', 'stream=codec_type:format=format_name', '-of', 'json', $source]);
        $probe->setTimeout(15);
        $probe->run();
        $data = json_decode($probe->getOutput(), true);
        $container = array_intersect(explode(',', $data['format']['format_name'] ?? ''), ['mp4', 'mov', 'webm', 'matroska', '3gp', 'mp3', 'wav', 'ogg', 'flac', 'aac', 'aiff', 'amr']);
        abort_unless($probe->isSuccessful() && $container && collect($data['streams'] ?? [])->contains('codec_type', 'audio'), 422, 'This sound could not be read. Try an MP3 or M4A file.');
    }

    /** A whole song for the library. @return int its length in seconds */
    public static function saveSong(string $source, string $target): int
    {
        (new Process([self::tool('ffmpeg'), '-nostdin', '-v', 'error', '-i', $source, '-map', '0:a:0', '-vn', '-map_metadata', '-1', '-map_chapters', '-1',
            '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-y', $target]))->setTimeout(120)->run();
        $probe = new Process([self::tool('ffprobe'), '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', $target]);
        $probe->run();
        $seconds = (int) round((float) (json_decode($probe->getOutput(), true)['format']['duration'] ?? 0));
        abort_unless($seconds >= 5 && $seconds <= 900, 422, 'A song can be from 5 seconds to 15 minutes long.');
        return $seconds;
    }

    /** The square picture of a song. */
    public static function saveCover(string $source, string $target): void
    {
        $info = @getimagesize($source);
        abort_if(!$info || $info[0] * $info[1] > 25_000_000, 422, 'Use a smaller JPG, PNG or WebP picture.');
        $create = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp'][$info[2]] ?? null;
        $image = $create ? @$create($source) : false;
        abort_unless($image, 422, 'Use a JPG, PNG or WebP picture.');
        $side = min(imagesx($image), imagesy($image));
        $square = imagecreatetruecolor($side, $side);
        imagecopy($square, $image, 0, 0, intdiv(imagesx($image) - $side, 2), intdiv(imagesy($image) - $side, 2), $side, $side);
        self::webp($square, 600, $target);
    }

    /** How loud a song is, two values from 0 to 100 for each second. */
    public static function wave(string $source): array
    {
        $read = new Process([self::tool('ffmpeg'), '-nostdin', '-v', 'error', '-t', '900', '-i', $source, '-map', '0:a:0', '-ac', '1', '-ar', '4000', '-f', 's16le', '-']);
        $read->setTimeout(30)->run();
        if (!$read->isSuccessful() || $read->getOutput() === '') return [];
        $loud = array_map(fn ($part) => strlen($part) < 2 ? 0 : array_sum(array_map('abs', unpack('s*', $part))) / (strlen($part) / 2), str_split($read->getOutput(), 4000));
        $top = max($loud) ?: 1;
        return array_map(fn ($value) => (int) round(($value / $top) ** 1.4 * 100), $loud);
    }

    /** Sound beside a photo or text: the chosen part only, without the file's hidden data. */
    public static function saveSound(Story $story, string $source, float $start, float $volume, float $seconds = self::SOUND_SECONDS): void
    {
        $seconds = min(self::SOUND_MAX, $seconds);
        $target = self::directory($story).'/audio.m4a';
        (new Process([self::tool('ffmpeg'), '-nostdin', '-v', 'error', '-ss', (string) $start, '-i', $source, '-t', (string) $seconds, '-map', '0:a:0', '-vn', '-map_metadata', '-1', '-map_chapters', '-1',
            '-af', "aresample=48000,volume={$volume}", '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-y', $target]))->setTimeout(60)->run();
        $probe = new Process([self::tool('ffprobe'), '-v', 'error', '-show_entries', 'stream=codec_type:format=format_name,duration', '-of', 'json', $target]);
        $probe->run();
        $seconds = (float) (json_decode($probe->getOutput(), true)['format']['duration'] ?? 0);
        abort_unless($seconds >= 0.5, 422, 'This sound is too short. Choose another part.');
        $story->update(['audio' => "stories/{$story->id}/audio.m4a", 'duration_ms' => (int) round($seconds * 1000)]);
    }

    /** Runs after the browser has its answer: converting can take longer than the gateway waits. */
    public static function prepareVideo(int $storyId, bool $copy, ?array $sound = null, ?array $crop = null): void
    {
        $story = Story::find($storyId);
        if (!$story || $story->status !== 'preparing') return;
        $dir = self::directory($story);
        $source = $dir.'/original';
        $temporary = $dir.'/media.tmp.mp4';
        try {
            @set_time_limit(0);
            // Never past the edge, whatever was rounded on the way here.
            $cut = $crop ? vsprintf('crop=w=iw*%1$.5F:h=ih*%2$.5F:x=iw*%3$.5F:y=ih*%4$.5F,', [min($crop['w'], 1 - $crop['x']), min($crop['h'], 1 - $crop['y']), $crop['x'], $crop['y']]) : '';
            $copy = $copy && !$crop;
            $convert = $copy
                ? ['-c', 'copy']
                : ['-vf', $cut."scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-c:v', 'libx264', '-threads', '1', '-preset', 'veryfast', '-crf', '24', '-maxrate', (string) self::VIDEO_BITRATE, '-bufsize', (string) (self::VIDEO_BITRATE * 2), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k'];
            $inputs = ['-i', $source]; $maps = ['-map', '0:v:0', '-map', '0:a:0?'];
            if ($sound) {
                $inputs = [...$inputs, '-ss', (string) $sound['start'], '-i', $dir.'/sound'];
                // Both are padded with silence and cut at the video's end. amix halves the loudness, so it is doubled again.
                $music = "[1:a:0]aresample=48000,volume={$sound['music']},atrim=0:{$sound['plays']},apad";
                $mix = $sound['original'] === null ? $music.'[a]' : "[0:a:0]aresample=48000,volume={$sound['original']},apad[o];{$music}[m];[o][m]amix=inputs=2,volume=2,alimiter=limit=0.95[a]";
                $maps = ['-filter_complex', $mix, '-map', '0:v:0', '-map', '[a]', '-t', (string) $sound['seconds']];
                $convert = $copy ? ['-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k'] : $convert;
            }
            (new Process([self::tool('ffmpeg'), '-nostdin', '-v', 'error', ...$inputs, ...$maps, '-map_metadata', '-1', '-map_chapters', '-1', ...$convert, '-movflags', '+faststart', '-y', $temporary]))->setTimeout(600)->mustRun();
            (new Process([self::tool('ffmpeg'), '-nostdin', '-v', 'error', '-i', $temporary, '-frames:v', '1', '-threads', '1', '-vf', "scale=w='min(720,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease", '-y', $dir.'/poster.jpg']))->setTimeout(60)->mustRun();
            rename($temporary, $dir.'/media.mp4');
            Story::whereKey($storyId)->update(['status' => 'ready', 'media' => "stories/{$storyId}/media.mp4", 'poster' => "stories/{$storyId}/poster.jpg"]);
            rescue(fn () => StoryNotice::mentions($story->refresh()));
            rescue(fn () => StoryAhead::tell($story));
        } catch (\Throwable $error) {
            report($error);
            Story::whereKey($storyId)->update(['status' => 'failed']);
        } finally {
            foreach ([$source, $temporary, $dir.'/sound'] as $file) if (is_file($file)) unlink($file);
        }
    }

    /** The video in a full 9:16 picture, as the player shows it, with the words and stickers on top. Runs after the answer. */
    public static function makeFilm(int $storyId, int $userId): void
    {
        $story = Story::find($storyId);
        if (!$story) return;
        $dir = self::directory($story); $temporary = $dir."/film-{$userId}.tmp.mp4"; $result = 'failed';
        if (!is_file($dir."/film-{$userId}.png")) return; // already made
        try {
            @set_time_limit(0);
            $source = Storage::disk('local')->path($story->media);
            // Turned phone videos are upright by the time the filter sees them. Tall ones fill the picture, wide ones are shown whole.
            [$w, $h] = [1080, 1920]; $tall = 'lt(iw/ih,0.8)';
            $filter = "[0:v]scale=w='2*ceil(if({$tall},max({$w},{$h}*iw/ih),min({$w},{$h}*iw/ih))/2)':h='2*ceil(if({$tall},max({$h},{$w}*ih/iw),min({$h},{$w}*ih/iw))/2)',crop='min(iw,{$w})':'min(ih,{$h})',pad={$w}:{$h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1[v];[v][1:v]overlay=0:0,format=yuv420p[out]";
            (new Process([self::tool('ffmpeg'), '-nostdin', '-v', 'error', '-i', $source, '-i', $dir."/film-{$userId}.png", '-filter_complex_threads', '1', '-filter_complex', $filter, '-map', '[out]', '-map', '0:a:0?', '-map_metadata', '-1',
                '-c:v', 'libx264', '-threads', '2', '-preset', 'veryfast', '-crf', '22', '-c:a', 'copy', '-movflags', '+faststart', '-y', $temporary]))->setTimeout(230)->mustRun();
            rename($temporary, $dir."/film-{$userId}.mp4");
            $result = 'ready';
        } catch (\Throwable $error) {
            report($error);
        } finally {
            foreach ([$temporary, $dir."/film-{$userId}.png"] as $file) if (is_file($file)) unlink($file);
            \Illuminate\Support\Facades\Cache::put("story-film:{$storyId}:{$userId}", $result, 3600);
            \Illuminate\Support\Facades\Cache::forget('story-film-busy:'.$userId);
        }
    }

    public static function directory(Story $story): string
    {
        Storage::disk('local')->makeDirectory("stories/{$story->id}");
        return Storage::disk('local')->path("stories/{$story->id}");
    }

    public static function forget(int $storyId): void
    {
        Storage::disk('local')->deleteDirectory("stories/{$storyId}");
    }

    /** Expired stories stay in their owner's archive for a week. Removed are older ones, failed ones, stuck conversions, abandoned uploads and folders without a story. */
    public static function prune(): int
    {
        $disk = Storage::disk('local');
        $expired = Story::where('expires_at', '<=', now()->subDays(StoryAccess::ARCHIVE_DAYS))->orWhere(fn ($failed) => $failed->where('expires_at', '<=', now())->where('status', '!=', 'ready'))->pluck('id');
        foreach ($expired as $id) self::forget($id);
        Story::whereIn('id', $expired)->delete();
        Story::where('status', 'preparing')->where('created_at', '<', now()->subMinutes(20))->update(['status' => 'failed']);
        foreach ($disk->files('stories/uploads') as $file) {
            if ($disk->lastModified($file) < now()->subDay()->timestamp) $disk->delete($file);
        }
        $known = Story::pluck('id')->flip();
        foreach ($disk->directories('stories') as $directory) {
            $id = basename($directory);
            // Saved copies are only for the download.
            foreach (glob($disk->path($directory).'/film*') ?: [] as $film) if (filemtime($film) < time() - 3600) @unlink($film);
            if (ctype_digit($id) && !$known->has((int) $id) && filemtime($disk->path($directory)) < time() - 3600) $disk->deleteDirectory($directory);
        }
        return $expired->count();
    }
}
