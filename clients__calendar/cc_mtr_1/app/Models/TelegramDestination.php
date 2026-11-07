<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TelegramDestination extends Model
{
    use SoftDeletes;
    protected $guarded = [];
    protected function casts(): array { return ['enabled' => 'boolean']; }

    public function savedTemplate(): BelongsTo
    {
        return $this->belongsTo(TelegramSavedTemplate::class, 'telegram_saved_template_id');
    }
}
