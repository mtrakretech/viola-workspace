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
        return $this->avatar ? Storage::disk('public')->url($this->avatar) : null;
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
        return !$this->isSuperAdmin() && $this->hasRole('production-team');
    }

    public function getAllPermissions(): \Illuminate\Support\Collection
    {
        return $this->cachedPermissions ??= (function () {
            $directPermissions = $this->permissions()->pluck('slug');
            $rolePermissions = $this->roles()
                ->with('permissions')
                ->get()
                ->flatMap(fn($role) => $role->permissions->pluck('slug'));

            return $directPermissions->merge($rolePermissions)->unique()->values();
        })();
    }
}
