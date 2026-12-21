<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;

/** Small WebP copies of client images for the file grid. Transparency is kept for logos. */
final class AssetPreview
{
    private const SIZE = 480;

    /** Null means the caller should send the original: it is small, animated, or too big to decode safely. */
    public static function path(string $source, int $size = self::SIZE): ?string
    {
        $info = @getimagesize($source);
        if (! $info || ! function_exists('imagewebp') || filesize($source) < 60_000) return null;
        $create = match ($info[2]) { IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp', default => null };
        if (! $create || $info[0] < 1 || $info[1] < 1) return null;
        if ($info[2] === IMAGETYPE_WEBP && ord(file_get_contents($source, false, null, 20, 1) ?: "\0") & 2 && file_get_contents($source, false, null, 12, 4) === 'VP8X') return null;
        $target = self::target($source, $size);
        if (is_file($target)) return $target;
        // GD needs about 5 bytes per pixel while decoding; stay well inside memory_limit.
        $limit = ini_parse_quantity((string) ini_get('memory_limit'));
        if ($info[0] * $info[1] > 100_000_000 || ($limit > 0 && $info[0] * $info[1] * 5 > $limit * 0.7)) return null;

        $temporary = null;
        try {
            $image = @$create($source);
            if (! $image) return null;
            if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
                $angle = [3 => 180, 6 => -90, 8 => 90][@exif_read_data($source)['Orientation'] ?? 1] ?? 0;
                if ($angle && ($rotated = imagerotate($image, $angle, 0))) $image = $rotated;
            }
            $scale = min(1, $size / max(imagesx($image), imagesy($image)));
            $width = max(1, (int) round(imagesx($image) * $scale));
            $height = max(1, (int) round(imagesy($image) * $scale));
            $small = imagecreatetruecolor($width, $height);
            imagealphablending($small, false);
            imagesavealpha($small, true);
            imagecopyresampled($small, $image, 0, 0, 0, 0, $width, $height, imagesx($image), imagesy($image));
            if (! is_dir(dirname($target)) && ! @mkdir(dirname($target), 0700, true) && ! is_dir(dirname($target))) return null;
            $temporary = tempnam(dirname($target), '.preview-');
            if (! $temporary || ! imagewebp($small, $temporary, 82) || filesize($temporary) === 0 || ! rename($temporary, $target)) return null;
            return $target;
        } catch (\Throwable $error) {
            report($error);
            return null;
        } finally {
            if ($temporary && is_file($temporary)) unlink($temporary);
        }
    }

    public static function forget(string $source): void
    {
        $target = self::target($source);
        if (is_file($target)) unlink($target);
    }

    private static function target(string $source, int $size = self::SIZE): string
    {
        $key = $source.'|'.@filesize($source).'|'.@filemtime($source).($size === self::SIZE ? '' : '|'.$size);
        return Storage::disk('local')->path('workspace-asset-previews/'.hash('sha256', $key).'.webp');
    }
}
