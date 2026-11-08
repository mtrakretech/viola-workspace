<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;

class BriefLink extends Model
{
    use HasFactory;

    public const ACCESS_NONE = 'none';
    public const ACCESS_PIN = 'pin';
    public const ACCESS_PASSWORD = 'password';

    protected $fillable = [
        'brief_submission_id',
        'created_by',
        'label',
        'token_hash',
        'token_encrypted',
        'custom_slug',
        'access_mode',
        'access_code_hash',
        'expires_at',
        'show_expiry_countdown',
        'revoked_at',
        'allow_edit_after_submit',
        'is_legacy',
        'auth_version',
        'last_accessed_at',
        'access_count',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'immutable_datetime',
            'show_expiry_countdown' => 'boolean',
            'revoked_at' => 'immutable_datetime',
            'last_accessed_at' => 'immutable_datetime',
            'allow_edit_after_submit' => 'boolean',
            'is_legacy' => 'boolean',
        ];
    }

    public function submission(): BelongsTo
    {
        return $this->belongsTo(BriefSubmission::class, 'brief_submission_id');
    }

    public static function createForSubmission(
        BriefSubmission $submission,
        ?string $token = null,
        bool $legacy = false,
        ?int $createdBy = null,
        string $label = 'Client link',
    ): self {
        $token ??= Str::random(48);

        return self::create([
            'brief_submission_id' => $submission->id,
            'created_by' => $createdBy,
            'label' => $label,
            'token_hash' => hash('sha256', $token),
            'token_encrypted' => Crypt::encryptString($token),
            'access_mode' => self::ACCESS_NONE,
            'allow_edit_after_submit' => true,
            'is_legacy' => $legacy,
        ]);
    }

    public function rawToken(): string
    {
        return Crypt::decryptString($this->token_encrypted);
    }

    public function shareUrl(): string
    {
        if ($this->custom_slug) {
            return route('brief.slug', ['slug' => $this->custom_slug]);
        }

        return route('brief.resume', ['token' => $this->rawToken()]);
    }

    public function requiresCode(): bool
    {
        // Fail closed when a protected mode is configured but its hash is missing.
        // Treating a missing hash as "no code" silently bypasses the intended gate.
        return $this->access_mode !== self::ACCESS_NONE;
    }

    public function unavailableReason(): ?string
    {
        if ($this->revoked_at) {
            return 'revoked';
        }

        if ($this->expires_at && $this->expires_at->lessThanOrEqualTo(now('UTC'))) {
            return 'expired';
        }

        return null;
    }

    public function unlockedSessionKey(): string
    {
        return 'brief_link_access_'.$this->getKey();
    }
}
