<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BatchTaskPlanningTest extends TestCase
{
    use RefreshDatabase;

    public function test_role_assigns_to_each_active_member_only(): void
    {
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $role = Role::create(['name' => 'Designers', 'slug' => 'batch-designers']);
        $second = User::factory()->create(['is_active' => true]);
        $inactive = User::factory()->create(['is_active' => false]);
        $role->users()->attach([$employee->id, $second->id, $inactive->id]);
        $this->actingAs($admin)->post('/tasks/batch', [
            'role_id' => $role->id, 'client_id' => $client->id,
            'tasks' => [['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-12-01']],
        ])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('tasks', 1);
        $this->assertEqualsCanonicalizing([$employee->id, $second->id], Task::firstOrFail()->assignees->pluck('id')->all());
    }

    public function test_role_without_active_members_is_rejected(): void
    {
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $role = Role::create(['name' => 'Empty', 'slug' => 'batch-empty']);
        $this->actingAs($admin)->post('/tasks/batch', [
            'role_id' => $role->id, 'client_id' => $client->id,
            'tasks' => [['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-12-01']],
        ])->assertSessionHasErrors('role_id');
        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_files_up_to_fifty_megabytes_are_accepted(): void
    {
        Storage::fake('local');
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $this->actingAs($admin)->post('/tasks/batch', [
            'user_id' => $employee->id, 'client_id' => $client->id,
            'tasks' => [['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-10-15', 'files' => [UploadedFile::fake()->create('large.pdf', 50 * 1024, 'application/pdf')]]],
        ])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('task_references', 1);
    }

    public function test_image_previews_require_the_assignee_or_an_admin(): void
    {
        Storage::fake('local');
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $other = User::factory()->create();
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aXcAAAAASUVORK5CYII=');
        $this->actingAs($admin)->post('/tasks/batch', [
            'user_id' => $employee->id, 'client_id' => $client->id,
            'tasks' => [['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-10-15', 'files' => [UploadedFile::fake()->createWithContent('reference.png', $png)], 'links' => ['https://example.com/one', 'https://example.com/two']]],
        ])->assertSessionHasNoErrors();
        $task = Task::firstOrFail();
        $this->assertCount(3, $task->references);
        $file = $task->references->firstWhere('kind', 'file');
        $path = "/tasks/{$task->id}/references/{$file->id}/preview";
        $this->actingAs($employee)->get($path)->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->actingAs($other)->get($path)->assertForbidden();
        $this->actingAs($employee)->get("/tasks/{$task->id}/references/".$task->references->firstWhere('kind', 'link')->id.'/preview')->assertNotFound();
    }

    public function test_references_are_saved_per_task_and_downloads_are_authorized(): void
    {
        Storage::fake('local');
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $other = User::factory()->create();
        $this->actingAs($admin)->post('/tasks/batch', [
            'user_id' => $employee->id, 'client_id' => $client->id,
            'tasks' => [
                ['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-10-15', 'files' => [UploadedFile::fake()->create('brief.pdf', 20, 'application/pdf')], 'links' => ['https://example.com/reference']],
                ['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-10-16'],
            ],
        ])->assertSessionHasNoErrors();
        [$task, $second] = Task::orderBy('id')->get()->all();
        $this->assertCount(2, $task->references);
        $this->assertCount(0, $second->references);
        $file = $task->references->firstWhere('kind', 'file');
        Storage::disk('local')->assertExists($file->value);
        $this->actingAs($employee)->get("/tasks/{$task->id}/references/{$file->id}")->assertOk();
        $this->actingAs($other)->get("/tasks/{$task->id}/references/{$file->id}")->assertForbidden();
        $this->actingAs($admin)->delete("/tasks/{$task->id}")->assertSessionHasNoErrors();
        Storage::disk('local')->assertMissing($file->value);
    }

    public function test_invalid_reference_rejects_the_whole_batch(): void
    {
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $this->actingAs($admin)->post('/tasks/batch', [
            'user_id' => $employee->id, 'client_id' => $client->id,
            'tasks' => [['work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-10-15', 'links' => ['javascript:alert(1)']]],
        ])->assertSessionHasErrors('tasks.0.links.0');
        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_viola_staff_can_manage_another_users_task_and_publish_design(): void
    {
        [, $employee, $client, $type] = $this->setupBatch();
        $type->update(['name' => 'Design', 'slug' => 'design']);
        $staff = User::factory()->create();
        $staff->roles()->attach(Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff']));
        $payload = ['user_id' => $employee->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-12-02', 'notes' => 'Initial'];
        $this->actingAs($staff)->post('/tasks', $payload)->assertSessionHasNoErrors();
        $task = Task::firstOrFail();
        $this->put('/tasks/'.$task->id, array_merge($payload, ['scheduled_date' => '2026-12-03', 'notes' => 'Updated']))->assertSessionHasNoErrors();
        $this->assertSame('Updated', $task->fresh()->notes);
        $this->put('/tasks/'.$task->id.'/published', ['published' => true])->assertSessionHasNoErrors();
        $this->assertNotNull($task->fresh()->published_at);
        $this->assertSame('pending', $task->fresh()->status);
        $this->actingAs($employee)->put('/tasks/'.$task->id.'/published', ['published' => false])->assertSessionHasNoErrors();
        $this->assertNull($task->fresh()->published_at);
        $outsider = User::factory()->create();
        $this->actingAs($outsider)->put('/tasks/'.$task->id.'/published', ['published' => true])->assertForbidden();
        $this->actingAs($staff)->delete('/tasks/'.$task->id)->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('tasks', ['id' => $task->id]);
    }

    public function test_legacy_design_task_can_be_published_without_changing_completion(): void
    {
        [$admin, $employee, $client, $type] = $this->setupBatch();
        $type->update(['name' => 'Design', 'slug' => 'post']);
        $task = Task::create(['user_id'=>$employee->id,'client_id'=>$client->id,'work_type_id'=>$type->id,'created_by'=>$admin->id,'scheduled_date'=>'2026-12-02','status'=>'completed']);
        $this->actingAs($admin)->put('/tasks/'.$task->id.'/published', ['published'=>true])->assertSessionHasNoErrors()->assertRedirect();
        $this->assertNotNull($task->fresh()->published_at);
        $this->assertSame('completed', $task->fresh()->status);
        $this->put('/tasks/'.$task->id.'/published', ['published'=>false])->assertSessionHasNoErrors();
        $this->assertNull($task->fresh()->published_at);
    }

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
        $tasks = collect(['post', 'prepare', 'both', 'production'])->map(fn ($mode) => [
            'work_type_id' => $type->id, 'task_mode' => $mode,
            'scheduled_date' => '2026-10-15', 'prepare_date' => '2026-10-14',
            'production_date' => '2026-10-16', 'notes' => $mode,
            // Nested IDs cannot override the shared selection.
            'user_id' => $admin->id, 'client_id' => 999999,
        ])->all();
        $this->actingAs($admin)->post('/tasks/batch', ['user_id' => $employee->id, 'client_id' => $client->id, 'tasks' => $tasks])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('tasks', 4);
        foreach (Task::all() as $task) {
            $this->assertSame($employee->id, $task->user_id);
            $this->assertSame($client->id, $task->client_id);
            $this->assertSame($admin->id, $task->created_by);
            $this->assertSame($task->notes, $task->getTaskMode());
            $this->assertSame('pending', $task->status);
        }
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
