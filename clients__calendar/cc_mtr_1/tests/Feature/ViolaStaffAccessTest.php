<?php
namespace Tests\Feature;

use App\Models\{Client, Role, Task, User, WorkType};
use Database\Seeders\ViolaStaffSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ViolaStaffAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_screen_time_scope(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        User::factory()->create(['is_active' => true]);
        $this->actingAs($user->fresh())->getJson('/workspace/activity/tracker')
            ->assertOk()->assertJsonCount(1, 'items')->assertJsonPath('items.0.id', $user->id);
        foreach (['manager', 'super-admin'] as $slug) {
            $role = Role::firstOrCreate(['slug' => $slug], ['name' => $slug]);
            $user->roles()->sync([$role->id]);
            $user->unsetRelation('roles');
            $this->actingAs($user->fresh())->getJson('/workspace/activity/tracker')
                ->assertOk()->assertJsonCount(2, 'items');
        }
    }

    public function test_staff_manages_shared_tasks_but_only_completes_assigned_work(): void
    {
        $this->seed(ViolaStaffSeeder::class);
        $staff = User::factory()->create(['is_active' => true]);
        $staff->roles()->attach(Role::where('slug', 'viola-staff')->firstOrFail());
        $other = User::factory()->create(['is_active' => true]);
        $client = Client::create(['name' => 'Test business', 'is_active' => true]);
        $type = WorkType::create(['name' => 'Design', 'slug' => 'post', 'color' => '#ffffff']);
        $make = fn ($user) => Task::create(['user_id' => $user->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'scheduled_date' => now()->toDateString(), 'status' => 'pending', 'created_by' => $other->id]);
        $own = $make($staff); $foreign = $make($other);
        $this->assertSame(2, $staff->scopeWorkspaceTasks(Task::query())->count());
        $this->assertTrue($staff->canCompleteWorkspaceTask($own, 'post'));
        $this->assertFalse($staff->canCompleteWorkspaceTask($foreign, 'post'));
        $this->actingAs($staff)->put('/tasks/'.$foreign->id.'/complete')->assertForbidden();
        $this->put('/tasks/'.$own->id.'/complete')->assertRedirect();
        $this->get('/calendar')->assertOk();
        $this->get('/calendar?user_id='.$other->id)->assertOk()->assertInertia(fn ($page) => $page
            ->where('canFilterOverview', true)->where('selectedUserId', $other->id)
            ->has('employees', 2)->has('clientPreviewClients', 1));
        $payload = ['user_id'=>$staff->id, 'client_id'=>$client->id, 'work_type_id'=>$type->id, 'task_mode'=>'post', 'scheduled_date'=>now()->toDateString(), 'notes'=>'Own edit'];
        $this->put('/tasks/'.$own->id, $payload)->assertRedirect();
        $this->assertSame('Own edit', $own->fresh()->notes);
        // Staff may hand their own task to a teammate (they can create tasks for others too); then hand it back.
        $this->put('/tasks/'.$own->id, [...$payload, 'user_id'=>$other->id])->assertRedirect();
        $this->assertSame($other->id, $own->fresh()->user_id);
        $own->update(['user_id' => $staff->id]);
        // Viola Staff manage all calendar tasks (edit/reassign), but complete only their own.
        $this->put('/tasks/'.$foreign->id, [...$payload, 'user_id' => $other->id])->assertRedirect();
        $second = Client::create(['name'=>'Other business', 'is_active'=>true]);
        $this->get('/calendar?client_id='.$second->id)->assertOk()->assertInertia(fn ($page) => $page
            ->where('selectedClientId', $second->id)->where('calendarOccurrencesByDate', []));

        $this->get('/reports')->assertOk();
        $this->get('/spaces')->assertOk();
        // Staff may create tasks; an empty form is rejected by validation.
        $this->post('/tasks', [])->assertSessionHasErrors();
        $this->getJson('/workspace/activity/tracker')->assertOk()->assertJsonCount(1, 'items');
        $this->seed(ViolaStaffSeeder::class);
        $this->assertSame(1, Role::where('slug', 'viola-staff')->count());
    }
    public function test_client_reports_and_tracker_do_not_leak_other_businesses(): void
    {
        $own = Client::create(['name' => 'Own business', 'is_active' => true]);
        $foreign = Client::create(['name' => 'SECRET OTHER BUSINESS', 'is_active' => true]);
        $client = User::factory()->create(['is_active' => true, 'client_id' => $own->id]);
        $role = Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client']);
        $client->roles()->attach($role);
        User::factory()->create(['is_active' => true, 'name' => 'SECRET OTHER USER']);
        $this->actingAs($client)->get('/reports')->assertOk()->assertDontSee('SECRET OTHER BUSINESS')->assertDontSee('SECRET OTHER USER');
        $this->get('/reports?client_id='.$foreign->id)->assertOk()->assertDontSee('SECRET OTHER BUSINESS');
        $this->getJson('/workspace/activity/tracker')->assertOk()->assertJsonCount(1, 'items')->assertDontSee('SECRET OTHER USER');
    }
}
