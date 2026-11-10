<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Client extends Model
{
    protected $fillable = [
        'name',
        'logo_path',
        'main_logo_path',
        'prepare_logo_path',
        'post_logo_path',
        'production_logo_path',
        'cgi_logo_path',
        'print_primary_color',
        'print_accent_color',
        'print_reel_color',
        'print_text_color',
        'description',
        'monthly_reels',
        'monthly_posts',
        'monthly_stories',
        'is_active',
    ];

    protected $appends = [
        'main_logo_url',
        'prepare_logo_url',
        'post_logo_url',
        'production_logo_url',
        'cgi_logo_url',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'monthly_reels' => 'integer',
            'monthly_posts' => 'integer',
            'monthly_stories' => 'integer',
        ];
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function monthlyTargets(): HasMany
    {
        return $this->hasMany(ClientMonthlyTarget::class);
    }

    public function getMainLogoUrlAttribute(): ?string
    {
        return $this->resolveLogoUrl($this->main_logo_path);
    }

    public function getPrepareLogoUrlAttribute(): ?string
    {
        return $this->resolveLogoUrl($this->prepare_logo_path);
    }

    public function getPostLogoUrlAttribute(): ?string
    {
        return $this->resolveLogoUrl($this->post_logo_path);
    }

    public function getProductionLogoUrlAttribute(): ?string
    {
        return $this->resolveLogoUrl($this->production_logo_path);
    }

    public function getCgiLogoUrlAttribute(): ?string
    {
        return $this->resolveLogoUrl($this->cgi_logo_path);
    }

    public function getLogoUrlForPhase(string $phase): ?string
    {
        if (! in_array($phase, ['prepare', 'post', 'production', 'cgi'], true)) {
            throw new InvalidArgumentException("Unsupported client logo phase [{$phase}].");
        }

        return $this->main_logo_url;
    }

    private function resolveLogoUrl(?string $path): ?string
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
