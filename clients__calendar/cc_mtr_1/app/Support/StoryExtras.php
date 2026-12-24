<?php

namespace App\Support;

use App\Models\User;

/** What lies on top of a story: stickers, a drawing and tagged people. Only known shapes are kept; anything else is refused. */
final class StoryExtras
{
    public const MAX_BYTES = 60_000;
    public const MAX_STICKERS = 20;
    public const MOVES = ['beat', 'bounce', 'spin', 'shake', 'float', 'swing'];

    /** @return array{extras: ?array, mentions: int[]} */
    public static function clean(?array $raw, User $author): array
    {
        if (!$raw) return ['extras' => null, 'mentions' => []];
        abort_if(strlen(json_encode($raw)) > self::MAX_BYTES, 422, 'This drawing is too detailed. Undo a few lines and try again.');
        $stickers = $raw['stickers'] ?? []; $lines = $raw['lines'] ?? []; $tags = $raw['tags'] ?? [];
        self::must(is_array($stickers) && is_array($lines) && is_array($tags) && count($stickers) <= self::MAX_STICKERS && count($lines) <= 300 && count($tags) <= self::MAX_STICKERS);
        self::must(array_is_list($stickers) && array_is_list($lines) && array_is_list($tags));
        foreach ([...$stickers, ...$lines, ...$tags] as $item) self::must(is_array($item));

        $people = self::people($author)->whereIn('id', array_filter([...array_column($stickers, 'user'), ...array_column($tags, 'user')], 'is_numeric'))->get(['id', 'name'])->keyBy('id');
        $ids = [];
        $clean = [];
        foreach ($stickers as $sticker) {
            $base = ['type' => $sticker['type'] ?? '', 'x' => self::number($sticker, 'x', 0, 100), 'y' => self::number($sticker, 'y', 0, 100),
                'size' => self::number($sticker, 'size', 5, 200), 'turn' => self::number($sticker, 'turn', 0, 360)];
            if ($base['type'] === 'mention') {
                $person = $people->get((int) ($sticker['user'] ?? 0));
                abort_unless($person, 422, 'You can only mention active team members.');
                $ids[] = $person->id;
                $clean[] = $base + ['user' => $person->id, 'text' => $person->name];
                continue;
            }
            $clean[] = $base + match ($base['type']) {
                'emoji' => ['text' => self::words($sticker['text'] ?? null, 16)] + self::motion($sticker),
                'badge' => ['text' => self::words($sticker['text'] ?? null, 24), 'look' => (int) self::number($sticker, 'look', 0, 7)] + self::motion($sticker),
                'date' => ['text' => self::day($sticker['text'] ?? null)],
                'weather' => ['text' => self::words($sticker['text'] ?? null, 40), 'temp' => (int) self::number($sticker, 'temp', -60, 70), 'icon' => self::words($sticker['icon'] ?? null, 8)],
                'countdown' => ['text' => self::words($sticker['text'] ?? '', 60, true), 'until' => self::moment($sticker['until'] ?? null)],
                'place' => ['text' => self::words($sticker['text'] ?? null, 60), 'lat' => self::number($sticker, 'lat', -90, 90, 5), 'lng' => self::number($sticker, 'lng', -180, 180, 5)],
                'link' => ['text' => self::words($sticker['text'] ?? null, 60), 'url' => self::address($sticker['url'] ?? null)],
                'time' => ['text' => self::words($sticker['text'] ?? null, 40)],
                'question' => ['id' => 's'.count($clean), 'text' => self::words($sticker['text'] ?? null, 120)],
                'poll' => ['id' => 's'.count($clean), 'text' => self::words($sticker['text'] ?? '', 120, true), 'options' => self::options($sticker['options'] ?? null)],
                default => self::must(false),
            };
        }
        $drawn = [];
        foreach ($lines as $line) {
            $points = $line['points'] ?? null;
            self::must(is_string($line['color'] ?? null) && preg_match('/^#[0-9a-f]{6}$/i', $line['color']) && is_array($points) && array_is_list($points) && count($points) >= 2 && count($points) % 2 === 0);
            foreach ($points as $value) self::must(is_int($value) && $value >= -200 && $value <= 2000);
            $drawn[] = ['color' => strtolower($line['color']), 'width' => self::number($line, 'width', 1, 80), 'points' => $points];
        }
        $named = [];
        foreach ($tags as $tag) {
            // The name in the text is what was typed, so it can be found and coloured again.
            if ($person = $people->get((int) ($tag['user'] ?? 0))) { $ids[] = $person->id; $named[] = ['user' => $person->id, 'text' => $person->name]; }
        }
        $extras = array_filter(['stickers' => $clean, 'lines' => $drawn, 'tags' => $named]);
        return ['extras' => $extras ?: null, 'mentions' => array_values(array_unique($ids))];
    }

    /** Team members who can be mentioned: never clients, never yourself. */
    public static function people(User $author)
    {
        return User::where('is_active', true)->whereKeyNot($author->id)->whereDoesntHave('roles', fn ($roles) => $roles->where('slug', 'client'));
    }

    public static function sticker(?array $extras, string $id): ?array
    {
        return collect($extras['stickers'] ?? [])->firstWhere('id', $id);
    }

    private static function options(mixed $options): array
    {
        self::must(is_array($options) && array_is_list($options) && count($options) >= 2 && count($options) <= 4);
        return array_map(fn ($option) => self::words($option, 40), $options);
    }

    private static function words(mixed $value, int $length, bool $empty = false): string
    {
        self::must(is_string($value));
        $value = trim($value);
        self::must(($empty || $value !== '') && mb_strlen($value) <= $length);
        return $value;
    }

    /** How an emoji or badge moves; nothing means it stands still. */
    private static function motion(array $sticker): array
    {
        if (!isset($sticker['move'])) return [];
        self::must(in_array($sticker['move'], self::MOVES, true));
        return ['move' => $sticker['move']];
    }

    private static function day(mixed $value): string
    {
        self::must(is_string($value) && preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $value, $part) && checkdate((int) $part[2], (int) $part[3], (int) $part[1]));
        return $value;
    }

    private static function moment(mixed $value): string
    {
        self::must(is_string($value) && preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?Z$/', $value) && ($time = strtotime($value)) !== false && $time > time() - 86400 && $time < time() + 5 * 366 * 86400);
        return gmdate('Y-m-d\TH:i:s\Z', $time);
    }

    /** Only web addresses: anything else could run code when someone taps it. */
    private static function address(mixed $value): string
    {
        self::must(is_string($value) && strlen($value) <= 500 && preg_match('~^https?://[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$~i', $value));
        return $value;
    }

    private static function number(array $item, string $key, float $min, float $max, int $decimals = 1): float
    {
        self::must(isset($item[$key]) && (is_int($item[$key]) || is_float($item[$key])));
        return round(min($max, max($min, $item[$key])), $decimals);
    }

    private static function must(bool $fine): void
    {
        abort_unless($fine, 422, 'Something on this story could not be saved. Remove the last sticker and try again.');
    }
}
