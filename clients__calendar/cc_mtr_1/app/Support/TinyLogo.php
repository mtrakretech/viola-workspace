<?php

namespace App\Support;

use App\Models\Client;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

/**
 * A client logo small enough to travel inside a Live Activity push: iOS gives those no network access.
 * It stands on black, like the Dynamic Island and our Lock Screen card; transparency would cost half the space.
 */
final class TinyLogo
{
    /** Apple allows 4 KB for the whole message, and base64 adds a third. */
    private const BYTES = 1900;

    public static function base64(?Client $client): ?string
    {
        $path = (string) $client?->main_logo_path;
        if ($path === '' || preg_match('#^(https?:|/)#', $path)) return null;
        $disk = Storage::disk('public');
        $small = dirname($path).'/display/'.basename($path).'.png';
        $file = $disk->path($disk->exists($small) ? $small : $path);
        if (!is_file($file)) return null;
        return Cache::remember('tiny-logo:'.md5($file.filemtime($file)), 86400, fn () => self::shrink($file) ?? '') ?: null;
    }

    public static function shrink(string $file): ?string
    {
        $info = @getimagesize($file);
        // Bigger originals have a display copy; do not decode a huge one just for this.
        if (!$info || !function_exists('imagewebp') || $info[0] * $info[1] > 16_000_000) return null;
        $image = @imagecreatefromstring((string) file_get_contents($file));
        if (!$image) return null;
        foreach ([[144, 80], [144, 55], [112, 60], [112, 40], [96, 40], [80, 35], [64, 35], [48, 25], [40, 10]] as [$side, $quality]) {
            $scale = min(1, $side / max($info[0], $info[1]));
            $width = max(1, (int) round($info[0] * $scale));
            $height = max(1, (int) round($info[1] * $scale));
            $small = imagecreatetruecolor($width, $height);
            imagefill($small, 0, 0, 0);
            imagealphablending($small, true);
            imagecopyresampled($small, $image, 0, 0, 0, 0, $width, $height, $info[0], $info[1]);
            ob_start();
            imagewebp($small, null, $quality);
            $bytes = (string) ob_get_clean();
            if ($bytes !== '' && strlen($bytes) <= self::BYTES) return base64_encode($bytes);
        }
        return null;
    }
}
