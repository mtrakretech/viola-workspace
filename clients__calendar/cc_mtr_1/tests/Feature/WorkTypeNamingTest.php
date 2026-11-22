<?php

namespace Tests\Feature;

use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkTypeNamingTest extends TestCase
{
    use RefreshDatabase;

    public function test_rename_preserves_ids_slugs_and_stories(): void
    {
        foreach (['post' => 'Post', 'over-post' => 'Over Post', 'over-reel' => 'Over Reel', 'reel' => 'Reel', 'story' => 'Stories'] as $slug => $name) {
            WorkType::updateOrCreate(['slug' => $slug], ['name' => $name, 'color' => '#FACC15', 'is_active' => true]);
        }
        $ids = WorkType::pluck('id', 'slug')->all();
        $migration = require database_path('migrations/2026_11_23_000001_rename_design_work_types.php');
        $migration->up();
        $migration->up();
        $this->assertSame($ids, WorkType::pluck('id', 'slug')->all());
        foreach (['post' => 'Design', 'over-post' => 'Extra Design', 'over-reel' => 'Extra Reel', 'reel' => 'Reel', 'story' => 'Stories'] as $slug => $name) {
            $this->assertDatabaseHas('work_types', ['slug' => $slug, 'name' => $name]);
        }
    }
}
