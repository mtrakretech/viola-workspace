<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Story extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['audience' => 'array', 'hidden' => 'boolean', 'expires_at' => 'datetime', 'user_id' => 'integer', 'duration_ms' => 'integer'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function scopeLive(Builder $query): void
    {
        $query->where('expires_at', '>', now());
    }
}
