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
    /** For the new apps, when big files are switched on. */
    private const BIG = ['photo' => 30, 'video' => 1700, 'voice' => 20, 'music' => 1700, 'file' => 1700];
    public const FULL = 'Viola cloud is full right now. Files over 100 MB have to wait. Please try again later.';
    private const SIDE = 2560;
    private const PREVIEW = 720;

    /** @return array<string, int> MB for whoever asks now */
    public static function limits(): array { return Chats::isNewApp() && config('services.chat_files.big') ? self::BIG : self::LIMITS; }

    private static function check(string $kind, int $bytes, array $limits): void
    {
        abort_if($bytes > $limits[$kind] * 1048576, 422, 'The file is larger than '.$limits[$kind].' MB.');
    }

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
                $rows[] = ['place' => $place] + (isset($one['file']) ? self::again($user, $one['file']) : (empty($one['waiting']) ? self::fresh($user, $one) : self::waiting($user, $one)));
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
        foreach ($media as $one) foreach ([empty($one['waiting']) ? $one['upload'] ?? null : null, $one['poster'] ?? null] as $upload) if ($upload) ChatUploads::forget($user, $upload);
    }

    /** Deletes folders that no message uses any more. */
    public static function forget(array $folders): void
    {
        $folders = array_unique($folders);
        $used = DB::table('workspace_chat_files')->whereIn('folder', $folders)->pluck('folder')->all();
        $free = array_values(array_diff($folders, $used));
        foreach ($free as $folder) Storage::disk('local')->deleteDirectory('chats/'.$folder);
        ChatVault::drop($free);
    }

    private static function again(int $user, string $id): array
    {
        $file = Chats::file($user, $id);
        abort_unless($file, 422, 'This file is not there any more.');
        abort_if($file->waiting !== null, 422, 'This file is still on its way.');
        return ['id' => (string) Str::uuid()] + array_diff_key((array) $file, ['id' => 1, 'place' => 1, 'message_seq' => 1, 'waiting' => 1]);
    }

    private static function fresh(int $user, array $one): array
    {
        $disk = Storage::disk('local');
        $kind = $one['kind']; $part = self::part($user, $one['upload']);
        abort_unless($disk->exists($part), 422, 'The upload was not found. Please try again.');
        $source = $disk->path($part);
        self::check($kind, filesize($source), self::LIMITS);
        $sent = Chats::isNewApp() ? ChatUploads::of($user, $one['upload']) : null;
        abort_if($sent && !ChatUploads::isWhole($sent), 422, 'The upload is not finished. Please try again.');
        $folder = (string) Str::uuid();
        $disk->makeDirectory('chats/'.$folder);
        $target = $disk->path('chats/'.$folder);
        try {
            $made = self::make($kind, $source, $target);
        } catch (\Throwable $error) {
            $disk->deleteDirectory('chats/'.$folder);
            throw $error;
        }
        return self::row($one, $folder, $made + ['bytes' => filesize($target.'/'.$made['file'])]);
    }

    private static function row(array $one, string $folder, array $made): array
    {
        $name = trim(preg_replace('/[\x00-\x1f\x7f\/\\\\]+/u', ' ', basename(str_replace('\\', '/', (string) ($one['name'] ?? '')))) ?? '');
        return $made + ['id' => $folder, 'kind' => $one['kind'], 'folder' => $folder, 'preview' => null, 'name' => mb_substr($name, 0, 200),
            'width' => null, 'height' => null, 'seconds' => isset($one['seconds']) ? (float) $one['seconds'] : null, 'wave' => empty($one['wave']) ? null : json_encode(array_map('intval', $one['wave']))];
    }

    private static function make(string $kind, string $source, string $target, int $seconds = 90): array
    {
        return match ($kind) {
            'photo' => self::photo($source, $target),
            'video' => self::video($source, $target, $seconds),
            'voice' => self::voice($source, $target),
            default => self::plain($source, $target),
        };
    }

    /** A message that is seen before its file is there: for now only the small picture that the phone made. */
    private static function waiting(int $user, array $one): array
    {
        self::check($one['kind'], (int) $one['size'], self::limits());
        abort_if(!ChatUploads::of($user, $one['upload']) && ChatVault::isFullFor((int) $one['size']), 422, self::FULL);
        $folder = (string) Str::uuid(); $disk = Storage::disk('local');
        $disk->makeDirectory('chats/'.$folder);
        $made = ['file' => ['photo' => 'media.jpg', 'video' => 'media.mp4', 'voice' => 'audio.m4a'][$one['kind']] ?? 'file', 'bytes' => (int) $one['size'], 'width' => $one['width'] ?? null, 'height' => $one['height'] ?? null];
        if (isset($one['poster']) && in_array($one['kind'], ['photo', 'video'], true)) {
            try {
                $picture = self::part($user, $one['poster']);
                abort_unless($disk->exists($picture), 422, 'The upload was not found. Please try again.');
                self::jpeg(self::picture($disk->path($picture)), self::PREVIEW, $disk->path("chats/$folder/poster.jpg"), 80);
                $made['preview'] = 'poster.jpg';
            } catch (\Throwable $error) { $disk->deleteDirectory('chats/'.$folder); throw $error; }
        }
        return self::row($one, $folder, $made);
    }

    /** All of a waiting file is there. @return array<string, mixed> what is new in its row */
    public static function finish(object $file, string $part, int $size, int $seconds): array
    {
        $disk = Storage::disk('local'); $source = $disk->path($part); $target = $disk->path('chats/'.$file->folder);
        $disk->makeDirectory('chats/'.$file->folder);
        if (in_array($file->kind, ['photo', 'video', 'voice'], true)) {
            $made = self::make($file->kind, $source, $target, $seconds);
        } else {
            // Moved, as a second copy of a large file takes long. It is there already when this was cut off the last time.
            if (is_file($source)) abort_unless(rename($source, $target.'/file'), 507, 'Could not save the file.');
            abort_unless(@filesize($target.'/file') === $size, 422, 'The upload is not finished. Please try again.');
            $made = ['file' => 'file'];
        }
        if (empty($made['preview'])) unset($made['preview']);
        return $made + ['bytes' => filesize($target.'/'.$made['file'])];
    }

    private static function plain(string $source, string $target): array
    {
        abort_unless(copy($source, $target.'/file'), 507, 'Could not save the file.');
        return ['file' => 'file'];
    }

    private static function picture(string $source): \GdImage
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
        return $image;
    }

    private static function photo(string $source, string $target): array
    {
        $image = self::picture($source);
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
    private static function video(string $source, string $target, int $seconds): array
    {
        $film = self::look($source, 'video');
        abort_unless(in_array($film['codec_name'], ['h264', 'hevc'], true), 422, 'Send this video as a file.');
        self::run(['ffmpeg', '-nostdin', '-v', 'error', '-i', $source, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1', '-c', 'copy',
            ...($film['codec_name'] === 'hevc' ? ['-tag:v', 'hvc1'] : []), '-movflags', '+faststart', '-y', $target.'/media.mp4'], $seconds);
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
        $disk->delete("chats/$folder/media.jpg"); ChatUploads::forget($user, $upload);
        return $folder;
    }

    /** Uploads that never became a message. */
    public static function prune(): int
    {
        ChatUploads::prune();
        $disk = Storage::disk('local');
        $old = array_filter([...$disk->files('chats/uploads'), ...array_filter($disk->files('chat-vault'), fn ($file) => str_ends_with($file, '.tmp'))],
            fn ($file) => $disk->lastModified($file) < now()->subDay()->getTimestamp() && !ChatUploads::isKnown($file));
        $disk->delete($old);
        return count($old);
    }
}
