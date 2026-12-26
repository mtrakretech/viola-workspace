<?php

namespace App\Models;

use App\Support\CalendarSettings;
use App\Support\FormerOwners;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

class Setting extends Model
{
    protected $fillable = ['key', 'value', 'type'];

    public static function get(string $key, mixed $default = null): mixed
    {
        $setting = Cache::rememberForever("setting.{$key}", function () use ($key) {
            return static::where('key', $key)->first();
        });

        return $setting?->value ?? $default;
    }

    public static function set(string $key, mixed $value, string $type = 'text'): void
    {
        static::updateOrCreate(
            ['key' => $key],
            ['value' => $value, 'type' => $type]
        );

        Cache::forget("setting.{$key}");
        Cache::forget('all_settings');
        Cache::forget('all_settings_display_assets_v2');
    }

    public static function getAllSettings(): array
    {
        return Cache::rememberForever('all_settings_display_assets_v2', function () {
            // Names of deleted people are for reports only; every page gets this list.
            $settings = static::where('key', 'not like', FormerOwners::KEY.'%')->pluck('value', 'key')->toArray();
            foreach (CalendarSettings::legacyKeys() as $legacyKey) {
                unset($settings[$legacyKey]);
            }
            $settings['logo'] = static::resolvePublicAssetUrl($settings['logo'] ?? null);

            return $settings;
        });
    }

    public static function clearCache(): void
    {
        $keys = static::pluck('key');
        foreach ($keys as $key) {
            Cache::forget("setting.{$key}");
        }
        Cache::forget('all_settings');
        Cache::forget('all_settings_display_assets_v2');
    }

    private static function resolvePublicAssetUrl(mixed $path): ?string
    {
        if (! is_string($path) || $path === '') {
            return null;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, '/')) {
            return $path;
        }

        if (! Storage::disk('public')->exists($path)) {
            return null;
        }

        return \App\Support\DisplayLogo::url($path);
    }
}
