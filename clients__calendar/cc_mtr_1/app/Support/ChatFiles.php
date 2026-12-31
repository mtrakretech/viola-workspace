<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;

/** Files of the chats live in private storage: chats/<folder>/. Photos, videos and voices lose their hidden data (location, device). */
final class ChatFiles
{
    public const LIMITS = ['photo' => 30, 'video' => 300, 'voice' => 20, 'music' => 50, 'file' => 100];
    private const SIDE = 2560;
    private const PREVIEW = 720;

    public static function part(int $user, string $upload): string { return "chats/uploads/{$user}-{$upload}.part"; }

    /**
     * Makes the files of one message from what was uploaded, or from files this person can see in another chat.
     * @return list<array<string, mixed>> rows for workspace_chat_files, without their message
     */
    public static function take(int $user, array $media): array
    {
        $rows = [];
        try {
            foreach (array_values($media) as $place => $one) {
                $rows[] = ['place' => $place] + (isset($one['file']) ? self::again($user, $one['file']) : self::fresh($user, $one));
            }
        } catch (\Throwable $error) {
            self::forget(array_column($rows, 'folder'));
            throw $error;
        }
        return $rows;
    }

    /** After the message is saved: the uploads are not needed any more. */
    public static function clean(int $user, array $media): void
    {
        foreach ($media as $one) if (isset($one['upload'])) Storage::disk('local')->delete(self::part($user, $one['upload']));
    }

    /** Deletes folders that no message uses any more. */
    public static function forget(array $folders): void
    {
        $folders = array_unique($folders);
        $used = DB::table('workspace_chat_files')->whereIn('folder', $folders)->pluck('folder')->all();
        foreach (array_diff($folders, $used) as $folder) Storage::disk('local')->deleteDirectory('chats/'.$folder);
    }

    private static function again(int $user, string $id): array
    {
        $file = Chats::file($user, $id);
        abort_unless($file, 422, 'This file is not there any more.');
        return ['id' => (string) Str::uuid()] + array_diff_key((array) $file, ['id' => 1, 'place' => 1, 'message_seq' => 1]);
    }

    private static function fresh(int $user, array $one): array
    {
        $disk = Storage::disk('local');
        $kind = $one['kind']; $part = self::part($user, $one['upload']);
        abort_unless($disk->exists($part), 422, 'The upload was not found. Please try again.');
        $source = $disk->path($part);
        abort_if(filesize($source) > self::LIMITS[$kind] * 1048576, 422, 'The file is larger than '.self::LIMITS[$kind].' MB.');
        $folder = (string) Str::uuid();
        $disk->makeDirectory('chats/'.$folder);
        $target = $disk->path('chats/'.$folder);
        try {
            $made = match ($kind) {
                'photo' => self::photo($source, $target),
                'video' => self::video($source, $target),
                'voice' => self::voice($source, $target),
                default => self::plain($source, $target),
            };
        } catch (\Throwable $error) {
            $disk->deleteDirectory('chats/'.$folder);
            throw $error;
        }
        $name = trim(preg_replace('/[\x00-\x1f\x7f\/\\\\]+/u', ' ', basename(str_replace('\\', '/', (string) ($one['name'] ?? '')))) ?? '');
        return $made + ['id' => $folder, 'kind' => $kind, 'folder' => $folder, 'preview' => null, 'name' => mb_substr($name, 0, 200), 'bytes' => filesize($target.'/'.$made['file']),
            'width' => null, 'height' => null, 'seconds' => isset($one['seconds']) ? (float) $one['seconds'] : null, 'wave' => empty($one['wave']) ? null : json_encode(array_map('intval', $one['wave']))];
    }

    private static function plain(string $source, string $target): array
    {
        abort_unless(copy($source, $target.'/file'), 507, 'Could not save the file.');
        return ['file' => 'file'];
    }

    private static function photo(string $source, string $target): array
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
            if ($angle && ($turned = imagerotate($image, $angle, 0))) $image = $turned;
        }
        [$width, $height] = self::jpeg($image, self::SIDE, $target.'/media.jpg', 86);
        self::jpeg($image, self::PREVIEW, $target.'/poster.jpg', 80);
        return ['file' => 'media.jpg', 'preview' => 'poster.jpg', 'width' => $width, 'height' => $height];
    }

    /** @return array{int, int} */
    private static function jpeg($image, int $side, string $target, int $quality): array
    {
        $scale = min(1, $side / max(imagesx($image), imagesy($image)));
        $width = max(1, (int) round(imagesx($image) * $scale)); $height = max(1, (int) round(imagesy($image) * $scale));
        $small = imagecreatetruecolor($width, $height);
        imagefill($small, 0, 0, imagecolorallocate($small, 255, 255, 255));
        imagecopyresampled($small, $image, 0, 0, 0, 0, $width, $height, imagesx($image), imagesy($image));
        abort_unless(imagejpeg($small, $target, $quality) && filesize($target) > 0, 507, 'Could not save the photo.');
        return [$width, $height];
    }

    private static function run(array $command, int $seconds): Process
    {
        $tools = config('services.client_assets.video_tools');
        abort_unless(is_string($tools) && is_executable($tools.'/'.$command[0]), 503, 'Videos and voice messages are not available right now.');
        $command[0] = $tools.'/'.$command[0];
        $process = new Process($command);
        $process->setTimeout($seconds);
        $process->run();
        return $process;
    }

    private static function look(string $source, string $kind): array
    {
        $data = json_decode(self::run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height:stream_side_data=rotation:format=format_name,duration', '-of', 'json', $source], 15)->getOutput(), true);
        $stream = collect($data['streams'] ?? [])->firstWhere('codec_type', $kind);
        // Only real containers: a playlist must never reach the converter.
        $isReal = array_intersect(explode(',', $data['format']['format_name'] ?? ''), ['mp4', 'mov', '3gp']);
        $seconds = (float) ($data['format']['duration'] ?? 0);
        abort_unless($stream && $isReal && $seconds > 0, 422, $kind === 'video' ? 'This video could not be read.' : 'This voice message could not be read.');
        return $stream + ['seconds' => $seconds];
    }

    /** The phone has made it small already, so only its hidden data goes. */
    private static function video(string $source, string $target): array
    {
        $film = self::look($source, 'video');
        abort_unless(in_array($film['codec_name'], ['h264', 'hevc'], true), 422, 'Send this video as a file.');
        self::run(['ffmpeg', '-nostdin', '-v', 'error', '-i', $source, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1', '-c', 'copy',
            ...($film['codec_name'] === 'hevc' ? ['-tag:v', 'hvc1'] : []), '-movflags', '+faststart', '-y', $target.'/media.mp4'], 90);
        abort_unless(@filesize($target.'/media.mp4') > 0, 422, 'This video could not be read.');
        $side = self::PREVIEW;
        self::run(['ffmpeg', '-nostdin', '-v', 'error', '-i', $target.'/media.mp4', '-frames:v', '1', '-vf', "scale='min($side,iw)':-2", '-q:v', '4', '-y', $target.'/poster.jpg'], 20);
        $turned = abs((int) collect($film['side_data_list'] ?? [])->pluck('rotation')->filter()->first()) % 180 === 90;
        return ['file' => 'media.mp4', 'preview' => @filesize($target.'/poster.jpg') > 0 ? 'poster.jpg' : null, 'seconds' => $film['seconds'],
            'width' => $film[$turned ? 'height' : 'width'], 'height' => $film[$turned ? 'width' : 'height']];
    }

    private static function voice(string $source, string $target): array
    {
        $voice = self::look($source, 'audio');
        self::run(['ffmpeg', '-nostdin', '-v', 'error', '-i', $source, '-map', '0:a:0', '-vn', '-map_metadata', '-1', ...($voice['codec_name'] === 'aac' ? ['-c', 'copy'] : ['-c:a', 'aac', '-b:a', '96k']), '-movflags', '+faststart', '-y', $target.'/audio.m4a'], 60);
        abort_unless(@filesize($target.'/audio.m4a') > 0, 422, 'This voice message could not be read.');
        return ['file' => 'audio.m4a', 'seconds' => $voice['seconds']];
    }

    /** The picture of a group. */
    public static function face(string $chat, int $user, string $upload): string
    {
        $disk = Storage::disk('local'); $part = self::part($user, $upload);
        abort_unless($disk->exists($part), 422, 'The upload was not found. Please try again.');
        $folder = (string) Str::uuid();
        $disk->makeDirectory('chats/'.$folder);
        try { self::photo($disk->path($part), $disk->path('chats/'.$folder)); } catch (\Throwable $error) { $disk->deleteDirectory('chats/'.$folder); throw $error; }
        $disk->delete(["chats/$folder/media.jpg", $part]);
        return $folder;
    }

    /** Uploads that never became a message. */
    public static function prune(): int
    {
        $disk = Storage::disk('local');
        $old = array_filter($disk->files('chats/uploads'), fn ($file) => $disk->lastModified($file) < now()->subDay()->getTimestamp());
        $disk->delete($old);
        return count($old);
    }
}
