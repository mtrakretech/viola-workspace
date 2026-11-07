<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CalendarScheduleImportTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_imports_only_post_tasks_and_skips_existing_duplicates(): void
    {
        $admin = $this->userWithRole('super-admin', 'Schedule Admin');
        $deyar = $this->userWithRole('artist', 'Deyar');
        $bejar = $this->userWithRole('artist', 'Bejar');
        $client = Client::create(['name' => 'Heaven Super Market', 'is_active' => true]);
        $post = $this->workType('post', 'Post');

        Task::create([
            'user_id' => $bejar->id,
            'client_id' => $client->id,
            'work_type_id' => $post->id,
            'scheduled_date' => '2026-12-01 00:00:00',
            'status' => 'pending',
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'cgi_status' => 'pending',
            'created_by' => $admin->id,
        ]);

        $response = $this->actingAs($admin)->post('/calendar/import-schedule', [
            'import_id' => '4fb8e77e-6db3-4e12-a3ef-72d3bd475a1d',
            'source_filename' => 'December Team Schedule.pdf',
            'target_month' => '2026-12',
            'tasks' => [
                ['user_id' => $bejar->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
                ['user_id' => $deyar->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
                ['user_id' => $bejar->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-02'],
                ['user_id' => $deyar->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
            ],
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success', 'Added 2 schedule tasks; skipped 2 existing duplicates.');
        $this->assertDatabaseCount('tasks', 3);
        $this->assertDatabaseHas('calendar_schedule_imports', [
            'id' => '4fb8e77e-6db3-4e12-a3ef-72d3bd475a1d',
            'source_filename' => 'December Team Schedule.pdf',
            'created_count' => 2,
            'skipped_count' => 2,
        ]);
        $this->assertDatabaseHas('tasks', [
            'user_id' => $deyar->id,
            'client_id' => $client->id,
            'work_type_id' => $post->id,
            'scheduled_date' => '2026-12-01 00:00:00',
            'status' => 'pending',
            'created_by' => $admin->id,
        ]);
    }

    public function test_import_rejects_dates_outside_the_selected_target_month(): void
    {
        $admin = $this->userWithRole('super-admin', 'Schedule Admin');
        $deyar = $this->userWithRole('artist', 'Deyar');
        $client = Client::create(['name' => 'Market', 'is_active' => true]);
        $post = $this->workType('post', 'Post');

        $this->actingAs($admin)->post('/calendar/import-schedule', [
            'import_id' => '4fb8e77e-6db3-4e12-a3ef-72d3bd475a1e',
            'source_filename' => 'December Team Schedule.pdf',
            'target_month' => '2026-12',
            'tasks' => [
                ['user_id' => $deyar->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-11-01'],
            ],
        ])->assertSessionHasErrors('tasks.0.scheduled_date');

        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_import_can_assign_pdf_columns_to_other_active_employee_accounts(): void
    {
        $admin = $this->userWithRole('super-admin', 'Schedule Admin');
        $employeeOne = $this->userWithRole('artist', 'Employee One');
        $employeeTwo = $this->userWithRole('artist', 'Employee Two');
        $client = Client::create(['name' => 'Market', 'is_active' => true]);
        $post = $this->workType('post', 'Post');

        $this->actingAs($admin)->post('/calendar/import-schedule', [
            'import_id' => '4fb8e77e-6db3-4e12-a3ef-72d3bd475a1f',
            'source_filename' => 'Team Schedule.pdf',
            'target_month' => '2026-12',
            'tasks' => [
                ['user_id' => $employeeOne->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
                ['user_id' => $employeeTwo->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
            ],
        ])->assertRedirect();

        $this->assertDatabaseCount('tasks', 2);
        $this->assertDatabaseHas('tasks', ['user_id' => $employeeOne->id, 'schedule_import_id' => '4fb8e77e-6db3-4e12-a3ef-72d3bd475a1f']);
        $this->assertDatabaseHas('tasks', ['user_id' => $employeeTwo->id, 'schedule_import_id' => '4fb8e77e-6db3-4e12-a3ef-72d3bd475a1f']);
    }

    public function test_super_admin_can_remove_only_tasks_created_by_one_pdf_import_batch(): void
    {
        $admin = $this->userWithRole('super-admin', 'Schedule Admin');
        $deyar = $this->userWithRole('artist', 'Deyar');
        $bejar = $this->userWithRole('artist', 'Bejar');
        $client = Client::create(['name' => 'Heaven Super Market', 'is_active' => true]);
        $post = $this->workType('post', 'Post');
        $importId = '4fb8e77e-6db3-4e12-a3ef-72d3bd475a20';

        $existingTask = Task::create([
            'user_id' => $bejar->id,
            'client_id' => $client->id,
            'work_type_id' => $post->id,
            'scheduled_date' => '2026-12-01',
            'status' => 'pending',
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'cgi_status' => 'pending',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)->post('/calendar/import-schedule', [
            'import_id' => $importId,
            'source_filename' => 'Team Schedule.pdf',
            'target_month' => '2026-12',
            'tasks' => [
                ['user_id' => $deyar->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
                ['user_id' => $bejar->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
                ['user_id' => $deyar->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-02'],
            ],
        ])->assertRedirect();

        $this->actingAs($admin)->delete("/calendar/import-schedule/{$importId}")
            ->assertRedirect()
            ->assertSessionHas('success', 'Removed 2 tasks from this PDF import.');

        $this->assertDatabaseCount('tasks', 1);
        $this->assertDatabaseHas('tasks', ['id' => $existingTask->id, 'schedule_import_id' => null]);
        $this->assertDatabaseHas('calendar_schedule_imports', [
            'id' => $importId,
            'created_count' => 2,
            'removed_count' => 2,
        ]);
    }

    public function test_import_rejects_client_accounts_as_assignees(): void
    {
        $admin = $this->userWithRole('super-admin', 'Schedule Admin');
        $artist = $this->userWithRole('artist', 'Deyar');
        $clientUser = $this->userWithRole('client', 'Heaven Super Market');
        $client = Client::create(['name' => 'Heaven Super Market', 'is_active' => true]);
        $post = $this->workType('post', 'Post');

        $this->actingAs($admin)->post('/calendar/import-schedule', [
            'import_id' => '4fb8e77e-6db3-4e12-a3ef-72d3bd475a21',
            'source_filename' => 'Team Schedule.pdf',
            'target_month' => '2026-12',
            'tasks' => [
                ['user_id' => $artist->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
                ['user_id' => $clientUser->id, 'client_id' => $client->id, 'work_type_id' => $post->id, 'scheduled_date' => '2026-12-01'],
            ],
        ])->assertSessionHasErrors('tasks');

        $this->assertDatabaseCount('tasks', 0);
    }

    private function userWithRole(string $slug, string $name): User
    {
        $role = Role::firstOrCreate(['slug' => $slug], ['name' => $name, 'description' => $name]);
        $user = User::factory()->create(['name' => $name, 'is_active' => true]);
        $user->roles()->attach($role);

        return $user;
    }

    private function workType(string $slug, string $name): WorkType
    {
        return WorkType::create([
            'name' => $name,
            'slug' => $slug,
            'color' => '#FACC15',
            'prepare_bg_color' => '#7C3AED',
            'post_bg_color' => '#059669',
            'is_active' => true,
        ]);
    }
}
