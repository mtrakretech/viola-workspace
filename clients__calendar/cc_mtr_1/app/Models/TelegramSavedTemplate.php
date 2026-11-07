<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TelegramSavedTemplate extends Model
{
    protected $guarded = [];

    public function destinations(): HasMany
    {
        return $this->hasMany(TelegramDestination::class, 'telegram_saved_template_id');
    }
}
