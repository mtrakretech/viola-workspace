<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SpaceNode extends Model
{
    protected $fillable = ['space_id', 'client_id', 'task_id', 'kind', 'content', 'file_name', 'file_path', 'x', 'y', 'wire_color', 'title'];
}
