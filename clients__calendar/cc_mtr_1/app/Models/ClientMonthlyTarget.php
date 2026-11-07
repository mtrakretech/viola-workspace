<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClientMonthlyTarget extends Model
{
    protected $fillable = ['client_id', 'month', 'reels', 'posts', 'stories'];

    protected function casts(): array
    {
        return ['reels' => 'integer', 'posts' => 'integer', 'stories' => 'integer'];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }
}
