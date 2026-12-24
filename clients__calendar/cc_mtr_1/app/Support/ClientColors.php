<?php

namespace App\Support;

use App\Models\Client;
use Illuminate\Support\Facades\Cache;

/**
 * A client's brand colours as a gradient that text can always be read on (contrast 4.5 or more everywhere on it).
 * Uses the colours saved with the client; when those are only white, black or untouched, the logo's strongest colour.
 */
final class ClientColors
{
    /** What the database fills in when nobody chose: not this client's colours. */
    private const UNTOUCHED = ['#FFD22E', '#0F3F35'];
    private const INKS = ['FFFFFF', '101010'];
    private const VIOLA = [59, 47, 38];

    /** @return array{from: string, to: string, ink: string, accent: string} hex without #. Accent is for the black Dynamic Island. */
    public static function for(?Client $client): array
    {
        $saved = [];
        foreach ([$client?->print_primary_color, $client?->print_accent_color] as $place => $hex) {
            $hex = strtoupper((string) $hex);
            if (!preg_match('/^#[0-9A-F]{6}$/', $hex) || ($place === 1 && $hex === self::UNTOUCHED[0]) || ($hex === self::UNTOUCHED[1] && strtoupper((string) $client->print_accent_color) === self::UNTOUCHED[0])) continue;
            $saved[$place] = [hexdec(substr($hex, 1, 2)), hexdec(substr($hex, 3, 2)), hexdec(substr($hex, 5, 2))];
        }
        // The client's Main color always leads (Edit client > Print settings). Only plain white or black may give way.
        $second = isset($saved[1]) && self::hasColor($saved[1]) ? $saved[1] : null;
        $main = $saved[0] ?? null;
        if (!$main || max($main) <= 40 || min($main) >= 235) {
            [$main, $second] = $main && self::hasColor($main) ? [$main, $second] : [$second ?? self::ofLogo($client) ?? $main ?? self::VIOLA, null];
        }
        return self::gradient($main, $second);
    }

    public static function gradient(array $main, ?array $second): array
    {
        $ink = self::contrast($main, self::rgb(self::INKS[0])) >= 3 ? self::INKS[0] : self::INKS[1];
        $toward = $ink === self::INKS[0] ? [0, 0, 0] : [255, 255, 255];
        $readable = function (array $color) use ($ink, $toward): array {
            for ($i = 0; $i < 40 && self::contrast($color, self::rgb($ink)) < 4.6; $i++) $color = self::mix($color, $toward, 0.06);
            return $color;
        };
        $from = $readable($main);
        // Two brand colours that are nearly the same give no gradient: use a deeper or lighter shade then.
        $shade = $ink === self::INKS[0] && max($from) > 60 ? [0, 0, 0] : (min($from) > 200 ? [150, 150, 150] : [255, 255, 255]);
        $to = $readable($second ?? self::mix($from, $shade, 0.4));
        if (self::distance($from, $to) < 40) $to = $readable(self::mix($from, $shade, 0.35));
        // The middle of two readable colours can be less readable than both: pull the end toward the start until it is fine.
        for ($i = 0; $i < 10 && self::contrast(self::mix($from, $to, 0.5), self::rgb($ink)) < 4.5; $i++) $to = self::mix($to, $from, 0.15);
        $accent = $main;
        for ($i = 0; $i < 40 && self::contrast($accent, [0, 0, 0]) < 8; $i++) $accent = self::mix($accent, [255, 255, 255], 0.06);
        return ['from' => self::hex($from), 'to' => self::hex($to), 'ink' => $ink, 'accent' => self::hex($accent)];
    }

    /** Not white, black or grey. */
    private static function hasColor(array $c): bool
    {
        $range = max($c) - min($c);
        return $range >= 24 && max($c) >= 40 && $range / max($c) >= 0.12;
    }

    private static function ofLogo(?Client $client): ?array
    {
        $logo = TinyLogo::base64($client);
        if (!$logo) return null;
        return Cache::remember('logo-color:'.md5($logo), 86400, function () use ($logo) {
            $image = @imagecreatefromstring((string) base64_decode($logo));
            if (!$image) return [];
            $groups = [];
            for ($y = 0; $y < imagesy($image); $y += 2) for ($x = 0; $x < imagesx($image); $x += 2) {
                $p = imagecolorat($image, $x, $y);
                $c = [($p >> 16) & 255, ($p >> 8) & 255, $p & 255];
                if (!self::hasColor($c) || max($c) < 70) continue;
                $key = intdiv($c[0], 48).'-'.intdiv($c[1], 48).'-'.intdiv($c[2], 48);
                $groups[$key] ??= [0, 0, 0, 0];
                foreach ($c as $i => $v) $groups[$key][$i] += $v;
                $groups[$key][3]++;
            }
            if (!$groups) return [];
            usort($groups, fn ($a, $b) => $b[3] <=> $a[3]);
            [$r, $g, $b, $n] = $groups[0];
            return $n < 12 ? [] : [intdiv($r, $n), intdiv($g, $n), intdiv($b, $n)];
        }) ?: null;
    }

    public static function contrast(array $a, array $b): float
    {
        $light = function (array $c): float {
            [$r, $g, $b] = array_map(fn ($v) => ($v /= 255) <= 0.04045 ? $v / 12.92 : (($v + 0.055) / 1.055) ** 2.4, $c);
            return 0.2126 * $r + 0.7152 * $g + 0.0722 * $b;
        };
        [$x, $y] = [$light($a), $light($b)];
        return (max($x, $y) + 0.05) / (min($x, $y) + 0.05);
    }

    public static function mix(array $a, array $b, float $part): array
    {
        return array_map(fn ($x, $y) => (int) round($x + ($y - $x) * $part), $a, $b);
    }

    public static function rgb(string $hex): array
    {
        return array_map(hexdec(...), str_split($hex, 2));
    }

    private static function distance(array $a, array $b): float
    {
        return sqrt(array_sum(array_map(fn ($x, $y) => ($x - $y) ** 2, $a, $b)));
    }

    private static function hex(array $c): string
    {
        return strtoupper(sprintf('%02x%02x%02x', ...$c));
    }
}
