<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class WorkspaceOverTaskTest extends TestCase
{
    use RefreshDatabase;

    public function test_external_over_task_requires_one_recipient_and_is_saved_without_creating_a_client(): void
    {
        $employee = User::factory()->create(['is_active' => true]);
        WorkType::create(['name' => 'Over Post', 'slug' => 'over-post', 'color' => '#FB7185', 'prepare_bg_color' => '#BE123C', 'post_bg_color' => '#E11D48', 'is_active' => true]);
        $payload = ['kind' => 'post', 'date' => '2026-11-14'];
        $this->actingAs($employee)->postJson('/workspace/over-tasks', $payload)->assertUnprocessable();
        $this->actingAs($employee)->postJson('/workspace/over-tasks', $payload + ['external_name' => 'Outside company', 'client_id' => 1])->assertUnprocessable();
        $this->actingAs($employee)->postJson('/workspace/over-tasks', $payload + ['external_name' => 'Outside company'])->assertCreated();
        $this->assertDatabaseHas('tasks', ['user_id' => $employee->id, 'client_id' => null, 'external_name' => 'Outside company']);
        $this->assertDatabaseCount('clients', 0);
    }

    public function test_over_task_is_saved_for_the_signed_in_user_and_blocked_for_unassigned_clients(): void
    {
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::create(['name' => 'Super Admin', 'slug' => 'super-admin']));
        $employee = User::factory()->create(['is_active' => true]);
        $client = Client::create(['name' => 'Sample client', 'is_active' => true]);
        $type = WorkType::create(['name' => 'Over Reel', 'slug' => 'over-reel', 'color' => '#FB7185', 'prepare_bg_color' => '#BE123C', 'post_bg_color' => '#E11D48', 'is_active' => true]);
        $payload = ['client_id' => $client->id, 'kind' => 'reel', 'date' => '2026-11-14', 'notes' => 'Extra reel'];
        Storage::fake('local');

        $this->actingAs($employee)->postJson('/workspace/over-tasks', $payload)->assertForbidden();
        $this->assertDatabaseCount('tasks', 0);

        $this->actingAs($admin)->post('/workspace/over-tasks', $payload + ['images' => [UploadedFile::fake()->image('example.jpg')]])->assertCreated();
        $this->assertDatabaseHas('tasks', ['user_id' => $admin->id, 'created_by' => $admin->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'scheduled_date' => '2026-11-14 00:00:00', 'status' => 'pending']);
        $reference = \App\Models\TaskReference::firstOrFail();
        Storage::disk('local')->assertExists($reference->value);
    }
}
