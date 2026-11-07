<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BatchTaskPlanningTest extends TestCase
{
    use RefreshDatabase;

    private function setupBatch(): array
    {
        $admin = User::factory()->create();
        $admin->roles()->attach(Role::create(['name' => 'Super Admin', 'slug' => 'super-admin']));
        $employee = User::factory()->create();
        $client = Client::create(['name' => 'Sample client', 'is_active' => true]);
        $type = WorkType::create(['name' => 'Post', 'slug' => 'post', 'color' => '#FFFF00', 'prepare_bg_color' => '#FFFF00', 'post_bg_color' => '#FFFF00', 'is_active' => true]);
        return [$admin, $employee, $client, $type];
    }

    public function test_batch_saves_independent_phases_with_shared_client_and_employee(): void
    {
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $tasks = collect(['post', 'prepare', 'both', 'production', 'cgi'])->map(fn ($mode) => [
            'work_type_id' => $type->id, 'task_mode' => $mode,
            'scheduled_date' => '2026-10-15', 'prepare_date' => '2026-10-14',
            'production_date' => '2026-10-16', 'cgi_date' => '2026-10-17', 'notes' => $mode,
            // Nested IDs cannot override the shared selection.
            'user_id' => $admin->id, 'client_id' => 999999,
        ])->all();
        $this->actingAs($admin)->post('/tasks/batch', ['user_id' => $employee->id, 'client_id' => $client->id, 'tasks' => $tasks])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('tasks', 5);
        foreach (Task::all() as $task) {
            $this->assertSame($employee->id, $task->user_id);
            $this->assertSame($client->id, $task->client_id);
            $this->assertSame($admin->id, $task->created_by);
            $this->assertSame($task->notes, $task->getTaskMode());
            $this->assertSame('pending', $task->status);
        }
        $this->assertNull(Task::where('notes', 'cgi')->first()->scheduled_date);
    }

    public function test_invalid_row_prevents_the_entire_batch_from_saving(): void
    {
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $this->actingAs($admin)->post('/tasks/batch', [
            'user_id' => $employee->id, 'client_id' => $client->id,
            'tasks' => [
                ['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-10-15'],
                ['work_type_id' => $type->id, 'task_mode' => 'both', 'prepare_date' => '2026-10-14'],
            ],
        ])->assertSessionHasErrors('tasks.1.scheduled_date');
        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_batch_requires_create_permission(): void
    {
        [, $employee] = $this->setupBatch();
        $this->actingAs($employee)->post('/tasks/batch', [])->assertForbidden();
        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_empty_and_oversized_batches_are_rejected(): void
    {
        [$admin, $employee, $client, $type] = $this->setupBatch();
        foreach ([[], array_fill(0, 51, ['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-10-15'])] as $rows) {
            $this->actingAs($admin)->post('/tasks/batch', ['user_id' => $employee->id, 'client_id' => $client->id, 'tasks' => $rows])->assertSessionHasErrors('tasks');
        }
        $this->assertDatabaseCount('tasks', 0);
    }
}
