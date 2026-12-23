<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StoryTrack extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['seconds' => 'integer'];
    }

    public function label(): array
    {
        return ['id' => $this->id, 'title' => $this->title, 'artist' => $this->artist, 'cover' => (bool) $this->cover_url, 'page' => $this->page_url, 'license' => $this->license, 'license_url' => $this->license_url];
    }
}
