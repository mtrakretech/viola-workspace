<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $appends = ['avatar_url'];

    protected $fillable = [
        'name',
        'email',
        'email_verified_at',
        'password',
        'avatar',
        'is_active',
        'client_id',
        'telegram_usernames',
        'attendance_employee_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'client_id' => 'integer',
            'telegram_usernames' => 'array',
            'workspace_card_order' => 'array',
        ];
    }

    public function getAvatarUrlAttribute(): ?string
    {
        if (!$this->avatar) return null;
        // Uploaded avatars are shown small everywhere: send a 320 px WebP copy (see /workspace/avatars).
        if (preg_match('#^avatars/([A-Za-z0-9._-]+\.(?:jpe?g|png|webp))$#i', $this->avatar, $m)) {
            return preg_replace('#/storage$#', '', (string) config('filesystems.disks.public.url')).'/workspace/avatars/'.$m[1];
        }
        return Storage::disk('public')->url($this->avatar);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'user_role');
    }

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class, 'user_permission');
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function createdTasks(): HasMany
    {
        return $this->hasMany(Task::class, 'created_by');
    }

    public function hasRole(string $slug): bool
    {
        return $this->roles()->where('slug', $slug)->exists();
    }

    public function hasPermission(string $slug): bool
    {
        if ($this->is_active && in_array($slug, ['workspace-ai','workspace-notes','workspace-search','workspace-profile'], true)) return true;
        if (!$this->isClient() && $this->hasRole('viola-staff') && in_array($slug, [
            'workspace-spaces','workspace-inspiration','workspace-assets-download','workspace-assets-upload',
            'workspace-reports-view','workspace-reports-fetch','workspace-attendance',
            'view-calendar','view-clients','view-tasks','view-own-tasks','view-production-team',
        ], true)) return true;
        if (!$this->isClient() && $this->hasRole('production-team') && in_array($slug, ['view-production-team','fill-production-team'], true)) return true;
        // Direct permission
        if ($this->permissions()->where('slug', $slug)->exists()) {
            return true;
        }

        // Permission via role — single eager-loaded query
        return $this->roles()->whereHas('permissions', function ($q) use ($slug) {
            $q->where('slug', $slug);
        })->exists();
    }

    protected ?bool $cachedIsSuperAdmin = null;
    protected ?bool $cachedIsClient = null;
    protected ?\Illuminate\Support\Collection $cachedPermissions = null;

    public function isSuperAdmin(): bool
    {
        return $this->cachedIsSuperAdmin ??= $this->hasRole('super-admin');
    }

    public function isClient(): bool
    {
        return $this->cachedIsClient ??= $this->hasRole('client');
    }

    public function accountType(): string
    {
        if ($this->isSuperAdmin()) {
            return 'super-admin';
        }

        if ($this->isClient()) {
            return 'client';
        }

        if ($this->isProductionOnly()) {
            return 'production';
        }

        return 'employee';
    }

    public function isProductionOnly(): bool
    {
        return $this->hasRole('production-team') && !$this->roles()->where('slug', '!=', 'production-team')->exists();
    }

    public function isDesigner(): bool
    {
        return !$this->isSuperAdmin() && !$this->isClient() && $this->hasRole('designer');
    }

    public function hasPostOnlyAccess(): bool
    {
        return $this->isDesigner() || $this->isProductionOnly();
    }

    public function canUsePasswordManager(): bool
    {
        return $this->isSuperAdmin() || (!$this->isClient() && $this->hasRole('viola-staff'));
    }

    public function hasWorkspaceOverview(): bool
    {
        return !$this->isClient() && ($this->isSuperAdmin() || $this->hasRole('viola-staff') || $this->hasRole('manager'));
    }

    public function canManageAllCalendarTasks(): bool
    {
        return !$this->isClient() && ($this->isSuperAdmin() || $this->hasRole('viola-staff'));
    }

    public function canCreateCalendarTasks(): bool
    {
        return !$this->isClient() && ($this->isSuperAdmin() || $this->hasRole('viola-staff') || $this->hasRole('manager') || $this->hasRole('content-writer'));
    }

    public function workspaceClients(): \Illuminate\Database\Eloquent\Builder
    {
        $query = Client::query()->where('is_active', true);
        if ($this->isClient()) return $query->where(function ($clients) {
            $clients->whereIn('id', $this->workspaceClientAssignments()->select('clients.id'));
            if ($this->client_id) $clients->orWhere('id', $this->client_id);
        });
        if ($this->hasWorkspaceOverview()) return $query;
        return $query->where(function ($clients) {
            $clients->whereIn('id', $this->workspaceClientAssignments()->select('clients.id'));
            if ($this->isClient()) {
                $clients->orWhere('id', $this->client_id ?? 0);
            } else {
                $clients->orWhereHas('tasks', fn ($tasks) => $tasks->assignedTo($this->id));
            }
        });
    }

    public function workspaceClientAssignments(): BelongsToMany
    {
        return $this->belongsToMany(Client::class, 'workspace_client_assignments');
    }

    public function scopeWorkspaceTasks(\Illuminate\Database\Eloquent\Builder $query, bool $includeProductionOverview = false): \Illuminate\Database\Eloquent\Builder
    {
        if ($this->hasWorkspaceOverview() || ($includeProductionOverview && $this->isProductionOnly())) return $query;
        if ($this->isClient()) return $query->whereIn('client_id', $this->workspaceClients()->select('id'));
        return $query->assignedTo($this->id);
    }

    public function canCompleteWorkspaceTask(Task $task, string $phase): bool
    {
        return $this->isSuperAdmin() || (!$this->isClient() && $task->isAssignedTo($this->id) && (
            ($this->hasPermission('workspace-post-complete') && $phase === 'post' && $task->scheduled_date !== null)
            || (!$this->isClient() && !$this->hasPostOnlyAccess() && $this->hasPermission('complete-tasks'))
        ));
    }

    public function getAllPermissions(): \Illuminate\Support\Collection
    {
        return $this->cachedPermissions ??= (function () {
            $directPermissions = $this->permissions()->pluck('slug');
            $rolePermissions = $this->roles()
                ->with('permissions')
                ->get()
                ->flatMap(fn($role) => $role->permissions->pluck('slug'));

            $defaults = collect(['workspace-ai','workspace-notes','workspace-search','workspace-profile']);
            if (!$this->isClient() && $this->hasRole('viola-staff')) $defaults = $defaults->merge(['workspace-spaces','workspace-inspiration','workspace-assets-download','workspace-assets-upload','workspace-reports-view','workspace-reports-fetch','workspace-attendance','view-calendar','view-clients','view-tasks','view-own-tasks','view-production-team']);
            return $directPermissions->merge($rolePermissions)->merge($defaults)->unique()->values();
        })();
    }
}
