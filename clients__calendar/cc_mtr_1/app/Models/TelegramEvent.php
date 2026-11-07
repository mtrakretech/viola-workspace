<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TelegramEvent extends Model
{
    protected $guarded = [];
    protected function casts(): array { return ['payload' => 'array']; }
}
