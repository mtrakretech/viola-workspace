<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CgiPhaseSupportTest extends TestCase
{
    use RefreshDatabase;

    public function test_cgi_mode_cannot_be_created_and_completion_route_is_removed(): void
    {
        $admin = User::factory()->create();
        $admin->roles()->attach(Role::create(['name' => 'Super Admin', 'slug' => 'super-admin']));
        $client = Client::create(['name' => 'Test client', 'is_active' => true]);
        $type = WorkType::create(['name' => 'Post', 'slug' => 'post', 'color' => '#FFFF00', 'prepare_bg_color' => '#FFFF00', 'post_bg_color' => '#FFFF00', 'is_active' => true]);
        $this->actingAs($admin)->post('/tasks', [
            'user_id' => $admin->id, 'client_id' => $client->id, 'work_type_id' => $type->id,
            'task_mode' => 'cgi', 'cgi_date' => '2026-11-07',
        ])->assertSessionHasErrors('task_mode');
        $this->assertDatabaseCount('tasks', 0);
        $this->actingAs($admin)->post('/tasks/1/cgi')->assertNotFound();
    }

    public function test_cgi_cleanup_preserves_other_task_data(): void
    {
        $user = User::factory()->create();
        $client = Client::create(['name' => 'Test client', 'is_active' => true, 'cgi_logo_path' => 'shared/logo.png']);
        $type = WorkType::create(['name' => 'Post', 'slug' => 'post', 'color' => '#FFFF00', 'prepare_bg_color' => '#FFFF00', 'post_bg_color' => '#FFFF00', 'is_active' => true]);
        $task = Task::create([
            'user_id' => $user->id, 'client_id' => $client->id, 'work_type_id' => $type->id,
            'scheduled_date' => '2026-11-08', 'cgi_date' => '2026-11-07', 'cgi_status' => 'completed',
            'cgied_at' => now(), 'notes' => 'Keep this note', 'created_by' => $user->id,
        ]);
        $cleanup = require database_path('migrations/2026_11_07_000001_remove_cgi_phase_data.php');
        $cleanup->up();
        $task->refresh();
        $this->assertNull($task->cgi_date);
        $this->assertNull($task->cgied_at);
        $this->assertSame('pending', $task->cgi_status);
        $this->assertSame('2026-11-08', $task->scheduled_date->format('Y-m-d'));
        $this->assertSame('Keep this note', $task->notes);
        $this->assertNull($client->fresh()->cgi_logo_path);
    }
}
