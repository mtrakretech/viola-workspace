<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SpaceNode extends Model
{
    protected static function booted(): void
    {
        static::addGlobalScope('active_client', function (\Illuminate\Database\Eloquent\Builder $query) {
            $query->where(fn ($nodes) => $nodes->whereNull('space_nodes.client_id')
                ->orWhereIn('space_nodes.client_id', Client::query()->where('is_active', true)->select('id')))
                ->where(fn ($nodes) => $nodes->whereNull('space_nodes.task_id')
                    ->orWhereIn('space_nodes.task_id', Task::query()->select('tasks.id')));
        });
    }

    protected $fillable = ['space_id', 'client_id', 'task_id', 'kind', 'content', 'file_name', 'file_path', 'x', 'y', 'wire_color', 'title'];
}
