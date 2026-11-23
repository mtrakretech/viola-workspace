<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ClientPortalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::create(2026, 4, 2, 9));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_client_users_can_authenticate_using_the_existing_login_screen(): void
    {
        $clientRole = $this->createRole('client', 'Client');
        $client = $this->createClient(['name' => 'Portal Client']);
        $user = $this->createUserWithRole($clientRole, [
            'email' => 'client@example.com',
            'client_id' => $client->id,
        ]);

        $response = $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($user);
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_client_users_only_receive_their_own_dashboard_and_calendar_data_without_private_fields(): void
    {
        $clientRole = $this->createRole('client', 'Client');
        $linkedClient = $this->createClient(['name' => 'Linked Client']);
        $otherClient = $this->createClient(['name' => 'Other Client']);
        $assignedEmployee = User::factory()->create();
        $portalUser = $this->createUserWithRole($clientRole, [
            'client_id' => $linkedClient->id,
        ]);
        $workType = $this->createWorkType();

        Task::create([
            'user_id' => $assignedEmployee->id,
            'client_id' => $linkedClient->id,
            'work_type_id' => $workType->id,
            'prepare_date' => '2026-04-02',
            'scheduled_date' => '2026-04-03',
            'production_date' => '2026-04-04',
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Private client note',
            'created_by' => $assignedEmployee->id,
        ]);

        Task::create([
            'user_id' => $assignedEmployee->id,
            'client_id' => $linkedClient->id,
            'work_type_id' => $workType->id,
            'prepare_date' => null,
            'scheduled_date' => null,
            'production_date' => null,
            'cgi_date' => '2026-04-05',
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'cgi_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Private CGI note',
            'created_by' => $assignedEmployee->id,
        ]);

        Task::create([
            'user_id' => $assignedEmployee->id,
            'client_id' => $otherClient->id,
            'work_type_id' => $workType->id,
            'prepare_date' => '2026-04-02',
            'scheduled_date' => '2026-04-03',
            'production_date' => null,
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Should never leak',
            'created_by' => $assignedEmployee->id,
        ]);

        \Illuminate\Support\Facades\DB::enableQueryLog();
        $dashboardResponse = $this->actingAs($portalUser)->get('/dashboard');
        $taskQueries = collect(\Illuminate\Support\Facades\DB::getQueryLog())
            ->filter(fn ($query) => str_contains($query['query'], 'from "tasks"'));
        \Illuminate\Support\Facades\DB::disableQueryLog();
        $this->assertCount(2, $taskQueries, 'One day-list query plus one monthly aggregate');
        $this->assertArrayNotHasKey('monthTasks', $dashboardResponse->viewData('page')['props']);
        $dashboardPage = $dashboardResponse->viewData('page');
        $dashboardTasks = data_get($dashboardPage, 'props.todayTasks');

        $dashboardResponse->assertOk();
        $this->assertCount(1, $dashboardTasks);
        $this->assertSame($linkedClient->name, $dashboardTasks[0]['client']['name']);
        $this->assertArrayNotHasKey('notes', $dashboardTasks[0]);
        $this->assertArrayNotHasKey('user', $dashboardTasks[0]);

        $calendarResponse = $this->actingAs($portalUser)->get('/calendar?month=4&year=2026');
        $calendarPage = $calendarResponse->viewData('page');
        $prepareTasks = data_get($calendarPage, 'props.dayTasksByDate.2026-04-02.prepare');
        $prepareOccurrences = data_get($calendarPage, 'props.calendarOccurrencesByDate.2026-04-02');

        $calendarResponse->assertOk();
        $this->assertCount(1, $prepareTasks);
        $this->assertCount(1, $prepareOccurrences);
        $this->assertSame($linkedClient->name, $prepareTasks[0]['client']['name']);
        $this->assertArrayNotHasKey('notes', $prepareTasks[0]);
        $this->assertArrayNotHasKey('user', $prepareTasks[0]);
        $this->assertNull($prepareOccurrences[0]['user']);
    }

    public function test_super_admin_can_preview_a_client_calendar_with_the_same_data_shape_as_the_client_view(): void
    {
        $superAdminRole = $this->createRole('super-admin', 'Super Admin');
        $clientRole = $this->createRole('client', 'Client');
        $admin = $this->createUserWithRole($superAdminRole, ['email' => 'admin@example.com']);
        $linkedClient = $this->createClient([
            'name' => 'Preview Client',
            'main_logo_path' => '/logos/preview-main.png',
            'print_primary_color' => '#123456',
            'print_accent_color' => '#FEDCBA',
            'print_reel_color' => '#FF3366',
        ]);
        $otherClient = $this->createClient(['name' => 'Other Client']);
        $assignedEmployee = User::factory()->create();
        $workType = $this->createWorkType();

        $this->createUserWithRole($clientRole, [
            'email' => 'preview-client@example.com',
            'client_id' => $linkedClient->id,
        ]);

        $this->createUserWithRole($clientRole, [
            'email' => 'other-client@example.com',
            'client_id' => $otherClient->id,
        ]);

        Task::create([
            'user_id' => $assignedEmployee->id,
            'client_id' => $linkedClient->id,
            'work_type_id' => $workType->id,
            'prepare_date' => '2026-04-09',
            'scheduled_date' => '2026-04-11',
            'production_date' => null,
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Hidden from preview mode',
            'created_by' => $assignedEmployee->id,
        ]);

        Task::create([
            'user_id' => $assignedEmployee->id,
            'client_id' => $otherClient->id,
            'work_type_id' => $workType->id,
            'prepare_date' => '2026-04-09',
            'scheduled_date' => '2026-04-11',
            'production_date' => null,
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Should not appear',
            'created_by' => $assignedEmployee->id,
        ]);

        $calendarResponse = $this->actingAs($admin)->get("/calendar?month=4&year=2026&client_id={$linkedClient->id}");
        $calendarPage = $calendarResponse->viewData('page');
        $prepareTasks = data_get($calendarPage, 'props.dayTasksByDate.2026-04-09.prepare');
        $prepareOccurrences = data_get($calendarPage, 'props.calendarOccurrencesByDate.2026-04-09');

        $calendarResponse->assertOk();
        $this->assertSame($linkedClient->id, data_get($calendarPage, 'props.selectedClientId'));
        $this->assertSame($linkedClient->id, data_get($calendarPage, 'props.previewClient.id'));
        $this->assertSame($linkedClient->name, data_get($calendarPage, 'props.previewClient.name'));
        $this->assertSame('/logos/preview-main.png', data_get($calendarPage, 'props.previewClient.main_logo_url'));
        $this->assertSame('#123456', data_get($calendarPage, 'props.previewClient.print_primary_color'));
        $this->assertSame('#FEDCBA', data_get($calendarPage, 'props.previewClient.print_accent_color'));
        $this->assertSame('#FF3366', data_get($calendarPage, 'props.previewClient.print_reel_color'));
        $this->assertCount(1, $prepareTasks);
        $this->assertCount(1, $prepareOccurrences);
        $this->assertSame($linkedClient->name, $prepareTasks[0]['client']['name']);
        $this->assertArrayNotHasKey('notes', $prepareTasks[0]);
        $this->assertArrayNotHasKey('user', $prepareTasks[0]);
        $this->assertNull($prepareOccurrences[0]['user']);
    }

    public function test_super_admin_employee_filter_exposes_selected_employee_for_print_scope(): void
    {
        $superAdminRole = $this->createRole('super-admin', 'Super Admin');
        $employeeRole = $this->createRole('employee', 'Employee');
        $admin = $this->createUserWithRole($superAdminRole, ['email' => 'admin@example.com']);
        $selectedEmployee = $this->createUserWithRole($employeeRole, ['name' => 'Adam', 'email' => 'adam@example.com']);
        $otherEmployee = $this->createUserWithRole($employeeRole, ['name' => 'Shah', 'email' => 'shah@example.com']);
        $client = $this->createClient(['name' => 'Versa Wellness']);
        $workType = $this->createWorkType();

        Task::create([
            'user_id' => $selectedEmployee->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'prepare_date' => '2026-04-20',
            'scheduled_date' => '2026-04-21',
            'production_date' => null,
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Selected employee task',
            'created_by' => $admin->id,
        ]);

        Task::create([
            'user_id' => $otherEmployee->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'prepare_date' => '2026-04-20',
            'scheduled_date' => '2026-04-21',
            'production_date' => null,
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Other employee task',
            'created_by' => $admin->id,
        ]);

        $calendarResponse = $this->actingAs($admin)->get("/calendar?month=4&year=2026&user_id={$selectedEmployee->id}");
        $calendarPage = $calendarResponse->viewData('page');
        $postOccurrences = data_get($calendarPage, 'props.calendarOccurrencesByDate.2026-04-21');

        $calendarResponse->assertOk();
        $this->assertSame($selectedEmployee->id, data_get($calendarPage, 'props.selectedEmployee.id'));
        $this->assertSame($selectedEmployee->name, data_get($calendarPage, 'props.selectedEmployee.name'));
        $this->assertNull(data_get($calendarPage, 'props.previewClient'));
        $this->assertNull(data_get($calendarPage, 'props.selectedClientId'));
        $this->assertCount(1, $postOccurrences);
        $this->assertSame($selectedEmployee->id, $postOccurrences[0]['user']['id']);
    }

    public function test_client_users_can_edit_their_profile_but_cannot_access_staff_routes_or_mutate_tasks(): void
    {
        $clientRole = $this->createRole('client', 'Client');
        $client = $this->createClient();
        $portalUser = $this->createUserWithRole($clientRole, [
            'client_id' => $client->id,
        ]);
        $assignedEmployee = User::factory()->create();
        $workType = $this->createWorkType();
        $task = Task::create([
            'user_id' => $assignedEmployee->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'prepare_date' => '2026-04-02',
            'scheduled_date' => '2026-04-03',
            'production_date' => '2026-04-04',
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Locked down',
            'created_by' => $assignedEmployee->id,
        ]);

        foreach (['/tasks', '/reports', '/users', '/roles', '/settings', '/spaces'] as $path) {
            $this->actingAs($portalUser)->get($path)->assertForbidden();
        }

        $this->actingAs($portalUser)->get('/profile')->assertOk();

        $this->actingAs($portalUser)->patch('/profile', [
            'name' => 'Updated Client Name',
            'email' => $portalUser->email,
        ])->assertSessionHasNoErrors();
        $this->actingAs($portalUser)->put('/password', [
            'current_password' => 'password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertSessionHasNoErrors();
        $this->actingAs($portalUser)->put("/tasks/{$task->id}/complete", ['notes' => 'done'])->assertForbidden();
        $this->actingAs($portalUser)->post("/tasks/{$task->id}/prepare", ['notes' => 'done'])->assertForbidden();
        $this->actingAs($portalUser)->post("/tasks/{$task->id}/produce", ['notes' => 'done'])->assertForbidden();
        $this->actingAs($portalUser)->put("/tasks/{$task->id}/revert", ['phase' => 'post'])->assertForbidden();
        $this->actingAs($portalUser)->delete("/tasks/{$task->id}")->assertForbidden();
    }

    public function test_super_admin_can_create_and_update_client_users_while_staff_users_still_edit_normally(): void
    {
        $superAdminRole = $this->createRole('super-admin', 'Super Admin');
        $clientRole = $this->createRole('client', 'Client');
        $employeeRole = $this->createRole('employee', 'Employee');
        $admin = $this->createUserWithRole($superAdminRole);
        $linkedClient = $this->createClient(['name' => 'Client Portal']);
        $staffUser = $this->createUserWithRole($employeeRole, ['email' => 'staff@example.com']);

        $createResponse = $this->actingAs($admin)->post('/users', [
            'name' => 'Client Contact',
            'email' => 'contact@example.com',
            'password' => 'secret123',
            'is_active' => true,
            'roles' => [$clientRole->id],
            'client_id' => $linkedClient->id,
        ]);

        $createResponse->assertSessionHasNoErrors();
        $this->assertDatabaseHas('users', [
            'email' => 'contact@example.com',
            'client_id' => $linkedClient->id,
        ]);

        $createdUser = User::where('email', 'contact@example.com')->firstOrFail();
        $this->assertTrue($createdUser->roles()->where('slug', 'client')->exists());

        $updateResponse = $this->actingAs($admin)->put("/users/{$staffUser->id}", [
            'name' => 'Updated Staff User',
            'email' => 'updated-staff@example.com',
            'password' => '',
            'is_active' => true,
            'roles' => [$employeeRole->id],
            'client_id' => '',
        ]);

        $updateResponse->assertSessionHasNoErrors();
        $this->assertDatabaseHas('users', [
            'id' => $staffUser->id,
            'name' => 'Updated Staff User',
            'email' => 'updated-staff@example.com',
            'client_id' => null,
        ]);
    }

    public function test_calendar_includes_each_client_main_logo_for_task_cards(): void
    {
        Storage::fake('public');
        $adminRole = $this->createRole('super-admin', 'Super Admin');
        $admin = $this->createUserWithRole($adminRole);
        $logoPath = UploadedFile::fake()->image('main-logo.png')->storePublicly('clients', 'public');
        $client = $this->createClient(['name' => 'Logo Client', 'main_logo_path' => $logoPath]);
        $workType = $this->createWorkType();
        Task::create([
            'user_id' => $admin->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'created_by' => $admin->id,
            'scheduled_date' => '2026-04-02',
            'status' => 'pending',
            'notes' => '',
        ]);

        $this->actingAs($admin)->get('/calendar?month=4&year=2026')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('dayTasksByDate.2026-04-02.post.0.client.name', 'Logo Client')
            ->where('dayTasksByDate.2026-04-02.post.0.client.main_logo_url', Storage::disk('public')->url($logoPath)));
    }

    public function test_super_admin_can_upload_and_replace_user_profile_pictures(): void
    {
        Storage::fake('public');
        $admin = $this->createUserWithRole($this->createRole('super-admin', 'Super Admin'));
        $employeeRole = $this->createRole('employee', 'Employee');
        $firstAvatar = UploadedFile::fake()->image('first-avatar.png');

        $this->actingAs($admin)->post('/users', [
            'name' => 'Avatar Employee',
            'email' => 'avatar-employee@example.com',
            'password' => 'secret123',
            'is_active' => true,
            'roles' => [$employeeRole->id],
            'client_id' => '',
            'avatar' => $firstAvatar,
        ])->assertSessionHasNoErrors();

        $employee = User::where('email', 'avatar-employee@example.com')->firstOrFail();
        $oldAvatarPath = $employee->avatar;
        $this->assertNotNull($oldAvatarPath);
        Storage::disk('public')->assertExists($oldAvatarPath);

        $secondAvatar = UploadedFile::fake()->image('second-avatar.png');
        $this->put("/users/{$employee->id}", [
            'name' => $employee->name,
            'email' => $employee->email,
            'password' => '',
            'is_active' => true,
            'roles' => [$employeeRole->id],
            'client_id' => '',
            'avatar' => $secondAvatar,
        ])->assertSessionHasNoErrors();

        $employee->refresh();
        $this->assertNotSame($oldAvatarPath, $employee->avatar);
        Storage::disk('public')->assertMissing($oldAvatarPath);
        Storage::disk('public')->assertExists($employee->avatar);
        $this->assertSame(Storage::disk('public')->url($employee->avatar), $employee->avatar_url);
    }

    public function test_client_role_requires_an_active_linked_client_and_cannot_be_mixed_with_staff_roles(): void
    {
        $superAdminRole = $this->createRole('super-admin', 'Super Admin');
        $clientRole = $this->createRole('client', 'Client');
        $employeeRole = $this->createRole('employee', 'Employee');
        $admin = $this->createUserWithRole($superAdminRole);
        $linkedClient = $this->createClient(['name' => 'Required Client']);

        $missingClientResponse = $this->actingAs($admin)->from('/users')->post('/users', [
            'name' => 'Broken Client User',
            'email' => 'broken@example.com',
            'password' => 'secret123',
            'is_active' => true,
            'roles' => [$clientRole->id],
            'client_id' => '',
        ]);

        $missingClientResponse
            ->assertRedirect('/users')
            ->assertSessionHasErrors('client_id');

        $mixedRolesResponse = $this->actingAs($admin)->from('/users')->post('/users', [
            'name' => 'Mixed Client User',
            'email' => 'mixed@example.com',
            'password' => 'secret123',
            'is_active' => true,
            'roles' => [$clientRole->id, $employeeRole->id],
            'client_id' => $linkedClient->id,
        ]);

        $mixedRolesResponse
            ->assertRedirect('/users')
            ->assertSessionHasErrors('roles');
    }

    public function test_clients_with_linked_login_accounts_cannot_be_deleted(): void
    {
        $superAdminRole = $this->createRole('super-admin', 'Super Admin');
        $clientRole = $this->createRole('client', 'Client');
        $admin = $this->createUserWithRole($superAdminRole);
        $client = $this->createClient(['name' => 'Protected Client']);

        $this->createUserWithRole($clientRole, [
            'client_id' => $client->id,
        ]);

        $response = $this->actingAs($admin)->delete("/clients/{$client->id}");

        $response->assertSessionHasErrors('error');
        $this->assertDatabaseHas('clients', [
            'id' => $client->id,
        ]);
    }

    private function createRole(string $slug, string $name): Role
    {
        return Role::firstOrCreate(
            ['slug' => $slug],
            [
                'name' => $name,
                'description' => "{$name} role",
            ]
        );
    }

    private function createClient(array $attributes = []): Client
    {
        return Client::create(array_merge([
            'name' => 'Client '.uniqid(),
            'is_active' => true,
        ], $attributes));
    }

    private function createUserWithRole(Role $role, array $attributes = []): User
    {
        $user = User::factory()->create($attributes);
        $user->roles()->attach($role);

        return $user->fresh(['roles', 'client']);
    }

    private function createWorkType(): WorkType
    {
        return WorkType::create([
            'name' => 'Posting',
            'slug' => 'posting',
            'color' => '#F0B90B',
            'prepare_bg_color' => '#FF4D4F',
            'post_bg_color' => '#22C55E',
            'is_active' => true,
        ]);
    }
}
