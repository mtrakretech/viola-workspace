<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * A notification sound for the Viola phone apps. The active one is downloaded by the apps
 * (iPhone: Library/Sounds, Android: its own notification channel) and named in every push.
 */
class WorkspaceNotificationSound extends Model
{
    protected $fillable = ['name', 'path', 'duration_ms', 'size', 'is_active', 'created_by'];
    protected $casts = ['is_active' => 'boolean'];

    /** File name the phones store and push payloads reference, e.g. viola-sound-7.wav. */
    public function fileName(): string
    {
        return 'viola-sound-'.$this->id.'.wav';
    }

    public function publicUrl(): string
    {
        return rtrim(config('app.url'), '/').'/workspace/notification-sounds/file/'.$this->id.'.wav';
    }

    public static function active(): ?self
    {
        $id = Cache::remember('workspace-active-sound', 300, fn () => static::where('is_active', true)->value('id') ?? 0);
        return $id ? static::find($id) : null;
    }

    public static function forgetActive(): void
    {
        Cache::forget('workspace-active-sound');
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'file' => $this->fileName(),
            'url' => $this->publicUrl(),
            'durationMs' => $this->duration_ms,
            'size' => $this->size,
            'active' => $this->is_active,
            'createdAt' => optional($this->created_at)->toIso8601String(),
        ];
    }
}
