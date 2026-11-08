<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class BriefAttachment extends Model
{
    use HasFactory;

    protected $fillable = [
        'brief_submission_id',
        'field_key',
        'disk',
        'path',
        'original_name',
        'mime_type',
        'size',
    ];

    protected $appends = [
        'url',
    ];

    public function submission(): BelongsTo
    {
        return $this->belongsTo(BriefSubmission::class, 'brief_submission_id');
    }

    public function url(): string
    {
        if ($this->exists) {
            return route('admin.submissions.attachments.view', [
                'submission' => $this->brief_submission_id,
                'attachment' => $this->getKey(),
            ]);
        }

        return Storage::disk($this->disk)->url($this->path);
    }

    public function getUrlAttribute(): string
    {
        return $this->url();
    }

    public function humanSize(): string
    {
        if ($this->size < 1024) {
            return $this->size.' B';
        }

        if ($this->size < 1024 * 1024) {
            return round($this->size / 1024, 1).' KB';
        }

        return round($this->size / 1024 / 1024, 1).' MB';
    }
}
