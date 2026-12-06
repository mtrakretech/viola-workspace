<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Task extends Model
{
    protected static function booted(): void
    {
        // Keep stored work intact so reactivating a client restores its tasks.
        static::addGlobalScope('active_client', function (\Illuminate\Database\Eloquent\Builder $query) {
            $query->where(fn ($tasks) => $tasks->whereNull('tasks.client_id')
                ->orWhereHas('client', fn ($clients) => $clients->where('clients.is_active', true)));
        });
    }

    protected $with = ['assignees:id,name,avatar'];
    public function assignees(): \Illuminate\Database\Eloquent\Relations\BelongsToMany { return $this->belongsToMany(User::class, 'task_assignees'); }
    public function isAssignedTo($id): bool { return (int) $this->user_id === (int) $id || $this->assignees->contains('id', $id); }
    public function scopeAssignedTo($query, $id) { return $query->where(fn ($q) => $q->where('user_id', $id)->orWhereHas('assignees', fn ($users) => $users->where('users.id', $id))); }
    public function references(): HasMany { return $this->hasMany(TaskReference::class); }
    public function spaceNodes(): HasMany { return $this->hasMany(SpaceNode::class); }
    protected $appends = [
        'task_mode',
        'effective_status',
        'phase_statuses',
    ];

    protected $fillable = [
        'user_id',
        'client_id',
        'external_name',
        'work_type_id',
        'scheduled_date',
        'prepare_date',
        'production_date',
        'cgi_date',
        'prepare_status',
        'production_status',
        'cgi_status',
        'prepared_at',
        'produced_at',
        'cgied_at',
        'status',
        'notes',
        'completed_at',
        'created_by',
        'schedule_import_id',
    ];

    protected function casts(): array
    {
        return [
            'scheduled_date' => 'date',
            'prepare_date' => 'date',
            'production_date' => 'date',
            'cgi_date' => 'date',
            'completed_at' => 'datetime',
            'prepared_at' => 'datetime',
            'produced_at' => 'datetime',
            'cgied_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function workType(): BelongsTo
    {
        return $this->belongsTo(WorkType::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function isCompleted(): bool
    {
        return $this->status === 'completed';
    }

    public function isPrepared(): bool
    {
        return $this->prepare_status === 'completed';
    }

    public function isProduced(): bool
    {
        return $this->production_status === 'completed';
    }

    public function isCgied(): bool
    {
        return $this->cgi_status === 'completed';
    }

    public function getTaskModeAttribute(): string
    {
        return $this->resolveTaskMode();
    }

    public function getEffectiveStatusAttribute(): string
    {
        return $this->isEffectivelyCompleted() ? 'completed' : 'pending';
    }

    public function getPhaseStatusesAttribute(): array
    {
        return [
            'prepare' => $this->isPrepared() ? 'completed' : 'pending',
            'post' => $this->isCompleted() ? 'completed' : 'pending',
            'production' => $this->isProduced() ? 'completed' : 'pending',
            'cgi' => $this->isCgied() ? 'completed' : 'pending',
        ];
    }

    public function getTaskMode(): string
    {
        return $this->resolveTaskMode();
    }

    public function isEffectivelyCompleted(): bool
    {
        return match ($this->getTaskMode()) {
            'prepare' => $this->isPrepared(),
            'both' => $this->isPrepared() && $this->isCompleted(),
            'production' => $this->isProduced(),
            'cgi' => $this->isCgied(),
            default => $this->isCompleted(),
        };
    }

    public function markCompleted(?string $notes = null): void
    {
        $this->update([
            'status' => 'completed',
            'completed_at' => now(),
            'notes' => $notes ?? $this->notes,
        ]);
    }

    public function markPrepared(?string $notes = null): void
    {
        $this->update([
            'prepare_status' => 'completed',
            'prepared_at' => now(),
            'notes' => $notes ?? $this->notes,
        ]);
    }

    public function markProduced(?string $notes = null): void
    {
        $this->update([
            'production_status' => 'completed',
            'produced_at' => now(),
            'notes' => $notes ?? $this->notes,
        ]);
    }

    public function markCgied(?string $notes = null): void
    {
        $this->update([
            'cgi_status' => 'completed',
            'cgied_at' => now(),
            'notes' => $notes ?? $this->notes,
        ]);
    }

    private function resolveTaskMode(): string
    {
        if ($this->cgi_date) {
            return 'cgi';
        }

        if ($this->production_date) {
            return 'production';
        }

        if ($this->prepare_date && $this->scheduled_date) {
            return 'both';
        }

        if ($this->prepare_date) {
            return 'prepare';
        }

        return 'post';
    }
}
