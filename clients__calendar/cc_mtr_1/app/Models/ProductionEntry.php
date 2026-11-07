<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductionEntry extends Model
{
    protected $fillable = ['position', 'recording_name', 'recorded_at', 'editing', 'posted', 'cancelled', 'editing_at', 'posted_at', 'cancelled_at', 'xam_changed_at', 'notes', 'updated_by', 'version'];

    protected function casts(): array
    {
        return ['recorded_at' => 'datetime', 'editing' => 'boolean', 'posted' => 'boolean', 'cancelled' => 'boolean', 'editing_at' => 'datetime', 'posted_at' => 'datetime', 'cancelled_at' => 'datetime', 'xam_changed_at' => 'datetime', 'position' => 'integer', 'version' => 'integer'];
    }

    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
