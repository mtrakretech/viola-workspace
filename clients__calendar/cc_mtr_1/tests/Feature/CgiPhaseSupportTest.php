<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CgiPhaseSupportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::create(2026, 4, 10, 9));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_super_admin_can_create_and_update_cgi_tasks(): void
    {
        $admin = $this->createSuperAdminUser(['create-tasks', 'edit-tasks']);
        $employee = User::factory()->create();
        $client = $this->createClient();
        $workType = $this->createWorkType();

        $createResponse = $this->actingAs($admin)->post('/tasks', [
            'user_id' => $employee->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'task_mode' => 'cgi',
            'cgi_date' => '2026-04-18',
            'notes' => 'Initial CGI render',
        ]);

        $createResponse->assertSessionHasNoErrors();

        $task = Task::firstOrFail();

        $this->assertSame('2026-04-18', optional($task->cgi_date)->format('Y-m-d'));
        $this->assertNull($task->scheduled_date);
        $this->assertNull($task->prepare_date);
        $this->assertNull($task->production_date);
        $this->assertSame('cgi', $task->getTaskMode());
        $this->assertSame('pending', $task->cgi_status);

        $updateResponse = $this->actingAs($admin)->put("/tasks/{$task->id}", [
            'user_id' => $employee->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'task_mode' => 'cgi',
            'cgi_date' => '2026-04-22',
            'notes' => 'Updated CGI render',
        ]);

        $updateResponse->assertSessionHasNoErrors();

        $task->refresh();

        $this->assertSame('2026-04-22', optional($task->cgi_date)->format('Y-m-d'));
        $this->assertSame('Updated CGI render', $task->notes);
    }

    public function test_super_admin_can_complete_and_revert_cgi_phase(): void
    {
        $admin = $this->createSuperAdminUser(['create-tasks']);
        $employee = User::factory()->create();
        $client = $this->createClient();
        $workType = $this->createWorkType();

        $task = Task::create([
            'user_id' => $employee->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'prepare_date' => null,
            'scheduled_date' => null,
            'production_date' => null,
            'cgi_date' => '2026-04-21',
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'cgi_status' => 'pending',
            'status' => 'pending',
            'created_by' => $admin->id,
        ]);

        $completeResponse = $this->actingAs($admin)->post("/tasks/{$task->id}/cgi", [
            'notes' => 'CGI complete',
        ]);

        $completeResponse->assertSessionHasNoErrors();

        $task->refresh();

        $this->assertSame('completed', $task->cgi_status);
        $this->assertNotNull($task->cgied_at);
        $this->assertSame('CGI complete', $task->notes);

        $revertResponse = $this->actingAs($admin)->put("/tasks/{$task->id}/revert", [
            'phase' => 'cgi',
        ]);

        $revertResponse->assertSessionHasNoErrors();

        $task->refresh();

        $this->assertSame('pending', $task->cgi_status);
        $this->assertNull($task->cgied_at);
    }

    public function test_dashboard_and_reports_include_cgi_metrics(): void
    {
        $admin = $this->createSuperAdminUser([]);
        $employee = User::factory()->create();
        $client = $this->createClient(['name' => 'Versa Wellness']);
        $workType = $this->createWorkType();

        Task::create([
            'user_id' => $employee->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'prepare_date' => null,
            'scheduled_date' => '2026-04-16',
            'production_date' => null,
            'cgi_date' => null,
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'cgi_status' => 'pending',
            'status' => 'pending',
            'created_by' => $admin->id,
        ]);

        Task::create([
            'user_id' => $employee->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'prepare_date' => null,
            'scheduled_date' => null,
            'production_date' => null,
            'cgi_date' => '2026-04-18',
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'cgi_status' => 'pending',
            'status' => 'pending',
            'created_by' => $admin->id,
        ]);

        $dashboardResponse = $this->actingAs($admin)->get('/dashboard');
        $dashboardPage = $dashboardResponse->viewData('page');

        $dashboardResponse->assertOk();
        $this->assertSame(1, data_get($dashboardPage, 'props.stats.total_month'));
        $this->assertSame(1, data_get($dashboardPage, 'props.stats.total_cgi_month'));

        $reportsResponse = $this->actingAs($admin)->get('/reports?start_date=2026-04-01&end_date=2026-04-30');
        $reportsPage = $reportsResponse->viewData('page');
        $phaseStats = collect(data_get($reportsPage, 'props.stats.phases'));
        $timelineRow = collect(data_get($reportsPage, 'props.stats.timeline'))
            ->firstWhere('raw_date', '2026-04-18');

        $reportsResponse->assertOk();
        $this->assertSame(1, $phaseStats->firstWhere('name', 'CGI Only')['count']);
        $this->assertSame(1, $timelineRow['cgis']);
    }

    private function createSuperAdminUser(array $permissionSlugs): User
    {
        $user = User::factory()->create();

        $role = Role::create([
            'name' => 'Super Admin',
            'slug' => 'super-admin',
            'description' => 'Full access',
        ]);

        $permissions = collect($permissionSlugs)->map(function (string $slug) {
            return Permission::create([
                'name' => ucwords(str_replace('-', ' ', $slug)),
                'slug' => $slug,
                'group' => 'Tasks',
            ]);
        });

        if ($permissions->isNotEmpty()) {
            $role->permissions()->sync($permissions->pluck('id'));
        }

        $user->roles()->attach($role);

        return $user;
    }

    private function createClient(array $attributes = []): Client
    {
        return Client::create(array_merge([
            'name' => 'Client '.uniqid(),
            'is_active' => true,
        ], $attributes));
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
