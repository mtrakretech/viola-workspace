<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductionPlan extends Model
{
    protected static function booted(): void
    {
        static::addGlobalScope('active_client', function (\Illuminate\Database\Eloquent\Builder $query) {
            $query->whereIn('production_plans.client_id', Client::query()->where('is_active', true)->select('id'));
        });
    }

    protected $fillable = ['client_id', 'month', 'source_count', 'override_count', 'extra_count'];

    protected function casts(): array
    {
        return ['source_count' => 'integer', 'override_count' => 'integer', 'extra_count' => 'integer'];
    }

    public function entries(): HasMany
    {
        return $this->hasMany(ProductionEntry::class);
    }

    /** Rows in the package, before any extra videos. */
    public function packageCount(): int
    {
        return $this->override_count ?? $this->source_count;
    }

    public function rowCount(): int
    {
        return $this->packageCount() + (int) $this->extra_count;
    }
}
