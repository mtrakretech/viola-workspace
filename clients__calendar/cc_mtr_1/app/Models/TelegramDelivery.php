<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TelegramDelivery extends Model
{
    protected $guarded = [];
    protected function casts(): array { return ['available_at' => 'datetime', 'claimed_at' => 'datetime', 'sent_at' => 'datetime']; }
    public function event() { return $this->belongsTo(TelegramEvent::class, 'telegram_event_id'); }
    public function destination() { return $this->belongsTo(TelegramDestination::class, 'telegram_destination_id'); }
}
