<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TaskReference extends Model
{
    protected $fillable = ['kind', 'name', 'value'];
    protected $hidden = ['value', 'created_at', 'updated_at'];

    public function task(): BelongsTo { return $this->belongsTo(Task::class); }
}
