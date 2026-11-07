<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TelegramConfig extends Model
{
    protected $guarded = [];
    protected $hidden = ['bot_token'];

    protected function casts(): array
    {
        return ['enabled' => 'boolean', 'bot_token' => 'encrypted', 'rules' => 'array', 'production_destination_ids' => 'array', 'worker_heartbeat' => 'datetime', 'silent' => 'boolean', 'disable_link_preview' => 'boolean', 'message_templates' => 'array', 'combine_changes' => 'boolean', 'notify_date' => 'boolean', 'notify_xam' => 'boolean'];
    }

    public static function defaults(): array
    {
        return ['editing' => 'both', 'posted' => 'both', 'cancelled' => 'both'];
    }
}
