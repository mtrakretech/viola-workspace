<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductionPlan extends Model
{
    protected $fillable = ['client_id', 'month', 'source_count', 'override_count'];

    protected function casts(): array
    {
        return ['source_count' => 'integer', 'override_count' => 'integer'];
    }

    public function entries(): HasMany
    {
        return $this->hasMany(ProductionEntry::class);
    }

    public function rowCount(): int
    {
        return $this->override_count ?? $this->source_count;
    }
}
