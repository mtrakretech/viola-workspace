<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class BriefSubmission extends Model
{
    use HasFactory;

    public const STATUS_DRAFT = 'draft';
    public const STATUS_SUBMITTED = 'submitted';

    protected $fillable = [
        'client_id',
        'status',
        'draft_token',
        'current_section',
        'business_name',
        'industry',
        'website',
        'phone',
        'email',
        'data',
        'submitted_at',
    ];

    protected function casts(): array
    {
        return [
            'data' => 'array',
            'submitted_at' => 'datetime',
        ];
    }

    public static function createDraft(): self
    {
        return self::create([
            'status' => self::STATUS_DRAFT,
            'draft_token' => Str::random(48),
            'data' => [],
        ]);
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(BriefAttachment::class);
    }

    public function links(): HasMany
    {
        return $this->hasMany(BriefLink::class, 'brief_submission_id');
    }

    public function preferredShareLink(): ?BriefLink
    {
        $activeLinks = $this->links
            ->filter(fn (BriefLink $link): bool => ! $link->revoked_at && $link->unavailableReason() !== 'expired')
            ->sortByDesc('id');

        return $activeLinks->first(fn (BriefLink $link): bool => filled($link->custom_slug))
            ?? $activeLinks->first();
    }

    public function displayResumeLink(): ?BriefLink
    {
        $links = $this->links->sortByDesc('id');

        return $links->first(fn (BriefLink $link): bool => filled($link->custom_slug))
            ?? $this->preferredShareLink()
            ?? $links->first();
    }

    public function syncFromData(array $data, ?int $currentSection = null): void
    {
        $data = self::normalizeAsciiDigits($data);

        $this->fill([
            'current_section' => $currentSection ?? $this->current_section,
            'business_name' => Arr::get($data, 'business_name'),
            'industry' => Arr::get($data, 'industry'),
            'website' => Arr::get($data, 'website'),
            'phone' => Arr::get($data, 'phone'),
            'email' => Arr::get($data, 'email'),
            'data' => $data,
        ]);
    }

    public function contactSummary(): string
    {
        return collect([$this->email, $this->phone])
            ->filter()
            ->map(fn (string $value): string => trim(self::normalizeAsciiDigits($value)))
            ->unique()
            ->implode(' / ');
    }

    public static function normalizeAsciiDigits(mixed $value): mixed
    {
        if (is_string($value)) {
            return strtr($value, [
                '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
                '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
                '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
                '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
            ]);
        }

        if (is_array($value)) {
            foreach ($value as $key => $item) {
                $value[$key] = self::normalizeAsciiDigits($item);
            }
        }

        return $value;
    }

    public static function formatAnswer(mixed $value): string
    {
        $value = self::normalizeAsciiDigits($value);

        if (is_bool($value)) {
            return $value ? 'Yes' : 'No';
        }

        if (is_array($value)) {
            $answer = array_is_list($value)
                ? collect($value)->map(fn (mixed $item): string => self::formatListAnswerItem($item))->filter()->implode(', ')
                : collect($value)->map(fn (mixed $item, string|int $key): string => self::formatKeyedAnswerItem($key, $item))->filter()->implode(', ');

            return $answer ?: 'No answer';
        }

        return filled($value) ? (string) $value : 'No answer';
    }

    protected static function formatListAnswerItem(mixed $item): string
    {
        if (! is_array($item)) {
            return filled($item) ? (string) $item : '';
        }

        $platform = Arr::get($item, 'platform');
        $url = Arr::get($item, 'url') ?? Arr::get($item, 'value');

        if (filled($platform) && filled($url)) {
            return trim((string) $platform).': '.trim((string) $url);
        }

        return collect($item)
            ->filter(fn (mixed $value): bool => filled($value) && ! is_array($value))
            ->map(fn (mixed $value): string => trim((string) $value))
            ->implode(': ');
    }

    protected static function formatKeyedAnswerItem(string|int $key, mixed $item): string
    {
        $value = is_array($item)
            ? collect($item)->map(fn (mixed $nested): string => self::formatListAnswerItem($nested))->filter()->implode(' / ')
            : (filled($item) ? (string) $item : '');

        return filled($value)
            ? Str::headline((string) $key).': '.$value
            : '';
    }
}
