<?php

namespace App\Services;

use App\Models\Client;
use Illuminate\Support\Facades\Storage;

class TelegramGraphicTemplate
{
    public const DEFAULT = "Client: {{client}}\n\nXAM Date: {{xam_date_row}}\nXAM Note: {{xam}}\n\nEdited: {{edited_checked_row}}\nPosted: {{posted_checked_row}}\nCanceled: {{canceled_checked_row}}\n\nSubmitted by: {{user}}";
    public const STRIP_WIDTH = 445.9278;
    public const STRIP_HEIGHT = 61.9344;

    public function banner(array $payload): string
    {
        $client = isset($payload['client_id']) ? Client::find($payload['client_id']) : null;
        $logo = $this->logo($client);
        $brand = $this->brand($logo, $client?->print_primary_color);
        $w = 795;
        $h = 147;
        $image = imagecreatetruecolor($w, $h);
        imagefill($image, 0, 0, imagecolorallocate($image, ...$brand));
        if ($logo) {
            $scale = min(220 / imagesx($logo), 111 / imagesy($logo));
            $lw = max(1, (int) round(imagesx($logo) * $scale));
            $lh = max(1, (int) round(imagesy($logo) * $scale));
            imagecopyresampled($image, $logo, (int) (($w - $lw) / 2), (int) (($h - $lh) / 2), 0, 0, $lw, $lh, imagesx($logo), imagesy($logo));
            imagedestroy($logo);
        } else {
            $label = mb_substr($client?->name ?? 'Client', 0, 30);
            $font = public_path('fonts/ViolaEng-Medium.ttf');
            imagettftext($image, 20, 0, (int) (($w - $this->width($label, $font, 20)) / 2), 73, imagecolorallocate($image, 255, 255, 255), $font, $label);
        }
        ob_start(); imagepng($image); $bytes = ob_get_clean(); imagedestroy($image);
        return $bytes;
    }

    // Render at 2x: fractional design dimensions are rounded only at rasterization.
    public function render(array $payload, string $template = self::DEFAULT): string
    {
        $client = isset($payload['client_id']) ? Client::find($payload['client_id']) : null;
        $logo = $this->logo($client);
        $brand = $this->brand($logo, $client?->print_primary_color);
        $font = public_path('fonts/ViolaEng-Medium.ttf');
        $bold = public_path('fonts/ViolaEng-Bold.ttf');
        $text = html_entity_decode(strip_tags(app(TelegramMessageTemplate::class)->render($template, $payload)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = str_replace(['✅', '❌', '⬜', '🎬'], ['[CHECK]', '[CROSS]', '', ''], $text);
        $lines = [];
        foreach (explode("\n", $text) as $line) {
            foreach ($this->wrap(trim($line), $bold, 34, 862) as $wrapped) $lines[] = $wrapped;
        }
        if (count($lines) > 100) throw new \InvalidArgumentException('Graphic layout is too long. Use fewer than 100 lines.');
        $contentHeight = array_sum(array_map(fn ($line) => $line === '' ? 35 : 78, $lines));
        $height = max(1010, 115 + $contentHeight + 200);
        $image = imagecreatetruecolor(1000, $height);
        imagefill($image, 0, 0, imagecolorallocate($image, 14, 23, 33));
        $card = imagecolorallocate($image, 25, 42, 54);
        $this->roundRect($image, 32, 38, 968, $height - 28, 46, $card);
        $white = imagecolorallocate($image, 246, 248, 250);
        $y = 120;
        foreach ($lines as $line) {
            if ($line === '') { $y += 35; continue; }
            $x = 66;
            $label = true;
            foreach (preg_split('/(\[CHECK\]|\[CROSS\])/', $line, -1, PREG_SPLIT_DELIM_CAPTURE) as $part) {
                if ($part === '[CHECK]' || $part === '[CROSS]') {
                    $x += 10;
                    $color = imagecolorallocate($image, ...($part === '[CHECK]' ? [40, 190, 73] : [234, 73, 73]));
                    if ($part === '[CHECK]') {
                        $this->roundRect($image, $x, $y - 36, $x + 39, $y + 4, 7, $color);
                        imagesetthickness($image, 5);
                        imageline($image, $x + 8, $y - 15, $x + 16, $y - 6, $white);
                        imageline($image, $x + 16, $y - 6, $x + 31, $y - 28, $white);
                    } else {
                        imagesetthickness($image, 6);
                        imageline($image, $x + 7, $y - 29, $x + 32, $y - 4, $color);
                        imageline($image, $x + 7, $y - 4, $x + 32, $y - 29, $color);
                    }
                    $x += 50;
                    $label = false;
                } else {
                    $segments = $label && str_contains($part, ':') ? explode(':', $part, 2) : null;
                    if ($segments) {
                        $heading = $segments[0].':';
                        imagettftext($image, 34, 0, $x, $y, $white, $bold, $heading);
                        $x += $this->width($heading, $bold, 34);
                        $part = $segments[1];
                    }
                    imagettftext($image, 34, 0, $x, $y, $white, $font, $part);
                    $x += $this->width($part, $font, 34);
                    $label = false;
                }
            }
            $y += 78;
        }
        $stripWidth = (int) round(self::STRIP_WIDTH * 2);
        $stripHeight = (int) round(self::STRIP_HEIGHT * 2);
        $left = (int) round((1000 - $stripWidth) / 2);
        $top = $height - $stripHeight - 88;
        $this->roundRect($image, $left, $top, $left + $stripWidth, $top + $stripHeight, 18, imagecolorallocate($image, ...$brand));
        if ($logo) {
            $scale = min(210 / imagesx($logo), 88 / imagesy($logo));
            $w = max(1, (int) round(imagesx($logo) * $scale));
            $h = max(1, (int) round(imagesy($logo) * $scale));
            imagecopyresampled($image, $logo, (int) ((1000 - $w) / 2), $top + (int) (($stripHeight - $h) / 2), 0, 0, $w, $h, imagesx($logo), imagesy($logo));
            imagedestroy($logo);
        } else {
            $label = mb_substr($client?->name ?? 'Client', 0, 30);
            imagettftext($image, 20, 0, (int) ((1000 - $this->width($label, $font, 20)) / 2), $top + 73, $white, $font, $label);
        }
        ob_start();
        imagepng($image);
        $bytes = ob_get_clean();
        imagedestroy($image);
        return $bytes;
    }

    private function logo(?Client $client): \GdImage|false
    {
        $relative = $client?->main_logo_path ?: $client?->logo_path;
        if (!$relative || str_contains($relative, '..') || str_starts_with($relative, '/') || preg_match('~^https?://~i', $relative)) return false;
        $path = Storage::disk('public')->path($relative);
        if (!is_file($path) || filesize($path) > 5 * 1024 * 1024) return false;
        $info = @getimagesize($path);
        if (!$info || $info[0] * $info[1] > 16000000) return false;
        return @imagecreatefromstring(file_get_contents($path));
    }

    private function brand(\GdImage|false $logo, ?string $fallback): array
    {
        $buckets = [];
        if ($logo) {
            for ($y = 0; $y < imagesy($logo); $y += max(1, (int) (imagesy($logo) / 60))) {
                for ($x = 0; $x < imagesx($logo); $x += max(1, (int) (imagesx($logo) / 60))) {
                    $c = imagecolorsforindex($logo, imagecolorat($logo, $x, $y));
                    $rgb = [$c['red'], $c['green'], $c['blue']];
                    if ($c['alpha'] > 60 || max($rgb) - min($rgb) < 35 || max($rgb) < 45) continue;
                    $key = implode(',', array_map(fn ($v) => (int) round($v / 24) * 24, $rgb));
                    $buckets[$key] = ($buckets[$key] ?? 0) + 1;
                }
            }
        }
        if ($buckets) { arsort($buckets); $rgb = array_map('intval', explode(',', array_key_first($buckets))); }
        else {
            $hex = preg_match('/^#[0-9a-f]{6}$/i', $fallback ?? '') ? $fallback : '#163e52';
            $rgb = [hexdec(substr($hex, 1, 2)), hexdec(substr($hex, 3, 2)), hexdec(substr($hex, 5, 2))];
        }
        $factor = min(1, 115 / max(1, max($rgb)));
        return array_map(fn ($v) => (int) round($v * $factor), $rgb);
    }

    private function width(string $text, string $font, int $size): int
    {
        $b = imagettfbbox($size, 0, $font, str_replace(['[CHECK]', '[CROSS]'], 'XXX', $text));
        return $b[2] - $b[0];
    }

    private function wrap(string $text, string $font, int $size, int $max): array
    {
        $lines = []; $line = '';
        foreach (preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY) as $char) {
            if ($line !== '' && $this->width($line.$char, $font, $size) > $max) { $lines[] = $line; $line = ''; }
            $line .= $char;
        }
        $lines[] = $line;
        return $lines;
    }

    private function roundRect(\GdImage $image, int $x1, int $y1, int $x2, int $y2, int $r, int $color): void
    {
        imagefilledrectangle($image, $x1 + $r, $y1, $x2 - $r, $y2, $color);
        imagefilledrectangle($image, $x1, $y1 + $r, $x2, $y2 - $r, $color);
        foreach ([[$x1 + $r, $y1 + $r], [$x2 - $r, $y1 + $r], [$x1 + $r, $y2 - $r], [$x2 - $r, $y2 - $r]] as [$x, $y]) imagefilledellipse($image, $x, $y, $r * 2, $r * 2, $color);
    }
}
