<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductionEntry extends Model
{
    protected $fillable = ['position', 'recording_name', 'recorded_at', 'editing', 'posted', 'cancelled', 'editing_at', 'posted_at', 'cancelled_at', 'xam_changed_at', 'notes', 'updated_by', 'version'];

    protected function casts(): array
    {
        return ['recorded_at' => 'datetime', 'editing' => 'boolean', 'posted' => 'boolean', 'cancelled' => 'boolean', 'editing_at' => 'datetime', 'posted_at' => 'datetime', 'cancelled_at' => 'datetime', 'xam_changed_at' => 'datetime', 'position' => 'integer', 'version' => 'integer'];
    }

    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    /** Who saved the row last; for a deleted person, the name kept in the row's history. */
    public function editorName(): ?string
    {
        if ($this->editor || $this->updated_by) return $this->editor?->name;

        return self::formerEditors()[$this->id] ?? null;
    }

    /** One query for the whole page, only when some row has no editor. */
    private static function formerEditors(): array
    {
        return once(fn () => \Illuminate\Support\Facades\DB::table('production_entry_changes as changes')
            ->join('production_entries as entries', 'entries.id', '=', 'changes.production_entry_id')
            ->whereNull('entries.updated_by')->orderBy('changes.id')
            ->get(['entries.id', 'changes.actor', 'changes.actor_id'])->keyBy('id')
            // A change without an account was made by someone deleted since; others are still here.
            ->whereNull('actor_id')->map->actor->all());
    }
}
