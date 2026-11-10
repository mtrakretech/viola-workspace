<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;

final class DisplayLogo
{
    public static function url(string $path): string
    {
        $disk = Storage::disk('public');
        $preview = self::previewPath($path);
        return $disk->url($disk->exists($preview) ? $preview : $path);
    }

    private static function previewPath(string $path): string
    {
        return dirname($path).'/display/'.basename($path).'.png';
    }

    public static function generate(string $path): void
    {
        if (! preg_match('#^(clients|settings)/[^/]+\.(png|jpe?g|webp)$#i', $path)) return;
        $disk = Storage::disk('public');
        $source = $disk->path($path);
        $destination = $disk->path(self::previewPath($path));
        if (is_file($destination) && filemtime($destination) >= filemtime($source)) return;
        $info = @getimagesize($source);
        if (! $info || max($info[0], $info[1]) <= 256) return;
        // ponytail: Bound decoding to 100 MP; use a background image worker above this ceiling.
        if ($info[0] * $info[1] > 100000000) throw new \RuntimeException('Logo exceeds the 100 MP display conversion limit.');
        $oldLimit = ini_get('memory_limit');
        ini_set('memory_limit', '1536M');
        $image = $thumb = null;
        $temporary = null;
        try {
            $image = match ($info[2]) {
                IMAGETYPE_PNG => imagecreatefrompng($source),
                IMAGETYPE_JPEG => imagecreatefromjpeg($source),
                IMAGETYPE_WEBP => imagecreatefromwebp($source),
                default => false,
            };
            if (! $image) throw new \RuntimeException('Logo could not be decoded.');
            $scale = 256 / max($info[0], $info[1]);
            $width = max(1, (int) round($info[0] * $scale));
            $height = max(1, (int) round($info[1] * $scale));
            $thumb = imagecreatetruecolor($width, $height);
            imagealphablending($thumb, false);
            imagesavealpha($thumb, true);
            imagecopyresampled($thumb, $image, 0, 0, 0, 0, $width, $height, $info[0], $info[1]);
            $disk->makeDirectory(dirname(self::previewPath($path)));
            $temporary = tempnam(dirname($destination), '.logo-');
            if (! $temporary || ! imagepng($thumb, $temporary, 6) || ! rename($temporary, $destination)) throw new \RuntimeException('Display logo could not be saved.');
        } finally {
            if ($image) imagedestroy($image);
            if ($thumb) imagedestroy($thumb);
            unset($image, $thumb);
            if ($temporary && is_file($temporary)) unlink($temporary);
            ini_set('memory_limit', $oldLimit);
        }
    }
}
