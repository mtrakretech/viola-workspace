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

    /** @return array{duration_ms: int, copy: bool} */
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
            'duration_ms' => (int) round($duration * 1000),
            'copy' => $video['codec_name'] === 'h264' && ($video['pix_fmt'] ?? '') === 'yuv420p' && max($video['width'], $video['height']) <= 1920
                && (!$audio || $audio['codec_name'] === 'aac') && in_array('mp4', $container, true),
        ];
    }

    /** Runs after the browser has its answer: converting can take longer than the gateway waits. */
    public static function prepareVideo(int $storyId, bool $copy): void
    {
        $story = Story::find($storyId);
        if (!$story || $story->status !== 'preparing') return;
        $dir = self::directory($story);
        $source = $dir.'/original';
        $temporary = $dir.'/media.tmp.mp4';
        try {
            @set_time_limit(0);
            $convert = $copy
                ? ['-c', 'copy']
                : ['-vf', "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-c:v', 'libx264', '-threads', '1', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac'];
            (new Process([self::tool('ffmpeg'), '-nostdin', '-v', 'error', '-i', $source, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1', ...$convert, '-movflags', '+faststart', '-y', $temporary]))->setTimeout(600)->mustRun();
            (new Process([self::tool('ffmpeg'), '-nostdin', '-v', 'error', '-i', $temporary, '-frames:v', '1', '-threads', '1', '-vf', "scale=w='min(480,iw)':h='min(480,ih)':force_original_aspect_ratio=decrease", '-y', $dir.'/poster.jpg']))->setTimeout(60)->mustRun();
            rename($temporary, $dir.'/media.mp4');
            Story::whereKey($storyId)->update(['status' => 'ready', 'media' => "stories/{$storyId}/media.mp4", 'poster' => "stories/{$storyId}/poster.jpg"]);
        } catch (\Throwable $error) {
            report($error);
            Story::whereKey($storyId)->update(['status' => 'failed']);
        } finally {
            foreach ([$source, $temporary] as $file) if (is_file($file)) unlink($file);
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

    /** Expired stories, stuck conversions, abandoned uploads and folders without a story. */
    public static function prune(): int
    {
        $disk = Storage::disk('local');
        $expired = Story::where('expires_at', '<=', now())->pluck('id');
        foreach ($expired as $id) self::forget($id);
        Story::whereIn('id', $expired)->delete();
        Story::where('status', 'preparing')->where('created_at', '<', now()->subMinutes(20))->update(['status' => 'failed']);
        foreach ($disk->files('stories/uploads') as $file) {
            if ($disk->lastModified($file) < now()->subDay()->timestamp) $disk->delete($file);
        }
        $known = Story::pluck('id')->flip();
        foreach ($disk->directories('stories') as $directory) {
            $id = basename($directory);
            if (ctype_digit($id) && !$known->has((int) $id) && filemtime($disk->path($directory)) < time() - 3600) $disk->deleteDirectory($directory);
        }
        return $expired->count();
    }
}
