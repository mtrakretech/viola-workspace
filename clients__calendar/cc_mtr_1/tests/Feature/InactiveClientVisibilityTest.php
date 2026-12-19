<?php

namespace Tests\Feature;

use App\Models\{Client, ProductionPlan, Role, Space, SpaceNode, Task, User, WorkType};
use App\Http\Controllers\CalendarReminderController;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Storage};
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class InactiveClientVisibilityTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private Client $client;
    private Task $task;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->travelTo(\Carbon\Carbon::parse('2026-12-06 12:00:00', 'Asia/Baghdad'));
        $this->admin = User::factory()->create(['is_active' => true]);
        $this->admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->client = Client::create(['name' => 'Hidden client', 'is_active' => true, 'monthly_reels' => 2]);
        $type = WorkType::firstOrCreate(['slug' => 'post'], ['name' => 'Post', 'color' => '#123456', 'is_active' => true]);
        $this->task = Task::create(['client_id' => $this->client->id, 'user_id' => $this->admin->id,
            'work_type_id' => $type->id, 'scheduled_date' => now()->toDateString(), 'notes' => 'Hidden content', 'created_by' => $this->admin->id]);
        $this->actingAs($this->admin);
    }

    public function test_deactivation_hides_calendar_dashboard_search_and_reports_and_reactivation_restores_work(): void
    {
        $this->get('/calendar?month=12&year=2026')->assertInertia(fn (Assert $p) => $p->has('calendarOccurrencesByDate.2026-12-06', 1));
        $this->client->update(['is_active' => false]);
        $this->get('/calendar?month=12&year=2026')->assertInertia(fn (Assert $p) => $p->has('calendarOccurrencesByDate', 0));
        $this->get('/dashboard')->assertInertia(fn (Assert $p) => $p->has('todayTasks', 0)->where('stats.total_today', 0));
        $this->get('/reports?start_date=2026-12-01&end_date=2026-12-31')->assertInertia(fn (Assert $p) => $p->where('totalTasks', 0)->has('productionReport.clients', 0));
        $this->getJson('/workspace/search?q=Hidden')->assertOk()->assertJsonCount(0, 'items');
        $this->put('/tasks/'.$this->task->id, [])->assertNotFound();
        $this->assertDatabaseHas('tasks', ['id' => $this->task->id]);
        $this->assertNull(Task::find($this->task->id));
        $this->client->update(['is_active' => true]);
        $this->get('/calendar?month=12&year=2026')->assertInertia(fn (Assert $p) => $p->has('calendarOccurrencesByDate.2026-12-06', 1));
    }

    public function test_external_tasks_and_active_client_tasks_remain_visible_for_staff(): void
    {
        $active = Client::create(['name' => 'Active client', 'is_active' => true]);
        $other = $this->task->replicate();
        $other->client_id = $active->id;
        $other->save();
        $external = $this->task->replicate();
        $external->client_id = null;
        $external->external_name = 'Independent work';
        $external->save();
        $this->client->update(['is_active' => false]);
        $this->assertEqualsCanonicalizing([$other->id, $external->id], Task::pluck('id')->all());
        $this->assertEqualsCanonicalizing([$other->id, $external->id], $this->admin->scopeWorkspaceTasks(Task::query())->pluck('id')->all());
        $this->assertCount(2, $this->admin->scopeWorkspaceTasks(Task::query()->assignedTo($this->admin->id))->get());
    }

    public function test_inactive_production_records_are_hidden_and_direct_access_is_blocked(): void
    {
        $plan = ProductionPlan::create(['client_id' => $this->client->id, 'month' => '2026-12', 'source_count' => 2]);
        $plan->entries()->create(['position' => 1, 'recording_name' => 'Hidden recording', 'recorded_at' => now(), 'updated_by' => $this->admin->id]);
        $this->client->update(['is_active' => false]);
        $this->get('/production-team?start_date=2026-12-01&end_date=2026-12-31')->assertInertia(fn (Assert $p) => $p->has('clients', 0)->has('pendingEditing', 0));
        $this->get('/production-team/'.$this->client->id)->assertNotFound();
        $this->get('/reports?start_date=2026-12-01&end_date=2026-12-31')->assertInertia(fn (Assert $p) => $p->where('reelSummary.scheduled', 0));
        $this->get('/reports/production-team/export?month=2026-12')->assertOk()->assertDontSee('Hidden recording');
        $this->assertNull(ProductionPlan::find($plan->id));
        $this->assertDatabaseHas('production_entries', ['production_plan_id' => $plan->id]);
    }

    #[\PHPUnit\Framework\Attributes\Group('needs-review')]
    public function test_assets_are_unavailable_but_management_can_reactivate_client(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('clients/hidden.png', 'image');
        $asset = DB::table('workspace_client_assets')->insertGetId(['client_id' => $this->client->id, 'category' => 'general', 'name' => 'Hidden image', 'path' => 'clients/hidden.png', 'created_at' => now(), 'updated_at' => now()]);
        $this->client->update(['is_active' => false]);
        $this->get('/clients/'.$this->client->id)->assertForbidden();
        $this->get('/clients/'.$this->client->id.'/assets/'.$asset)->assertForbidden();
        $this->get('/clients')->assertInertia(fn (Assert $p) => $p->where('clients.0.is_active', false)->missing('folderAssets.'.$this->client->id));
        $this->put('/clients/'.$this->client->id, ['name' => $this->client->name, 'is_active' => true])->assertSessionHasNoErrors();
        $this->get('/clients/'.$this->client->id)->assertOk();
    }

    public function test_reminders_and_space_images_disappear_without_deleting_them(): void
    {
        $reminder = DB::table('calendar_reminders')->insertGetId(['created_by' => $this->admin->id, 'user_id' => $this->admin->id, 'client_id' => $this->client->id, 'note' => 'Hidden reminder', 'remind_at' => now()->addMinutes(10), 'created_at' => now(), 'updated_at' => now()]);
        $space = Space::create(['name' => 'Board']);
        $node = SpaceNode::create(['space_id' => $space->id, 'task_id' => $this->task->id, 'kind' => 'text', 'content' => 'Hidden task node']);
        $independent = SpaceNode::create(['space_id' => $space->id, 'kind' => 'text', 'content' => 'Visible']);
        DB::table('space_connections')->insert(['source_id' => $node->id, 'target_id' => $independent->id]);
        Storage::fake('local');
        Storage::disk('local')->put('spaces/hidden.png', 'image');
        $asset = DB::table('space_assets')->insertGetId(['space_node_id' => $node->id, 'kind' => 'file', 'name' => 'Hidden', 'value' => 'spaces/hidden.png', 'created_at' => now(), 'updated_at' => now()]);
        $this->client->update(['is_active' => false]);
        $this->assertCount(0, CalendarReminderController::visible($this->admin, now(), now(), true));
        $this->get('/spaces/'.$space->id)->assertInertia(fn (Assert $p) => $p->has('nodes', 1)->has('connections', 0)->has('tasks', 0));
        $this->get('/spaces/assets/'.$asset)->assertNotFound();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 0);
        $this->assertDatabaseHas('space_nodes', ['id' => $node->id]);
        $this->assertDatabaseHas('calendar_reminders', ['id' => $reminder]);
    }
}
