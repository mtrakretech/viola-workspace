<?php
namespace Tests\Feature;
use App\Models\{User,Role};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;
class ReminderLifecycleTest extends TestCase {
 use RefreshDatabase;
 public function test_creation_due_delivery_and_completion_are_distinct_and_early_completion_is_blocked(): void {
  $this->travelTo(\Carbon\Carbon::parse('2026-12-15 09:00:00','Asia/Baghdad'));
  $admin=User::factory()->create(['is_active'=>true]);
  $admin->roles()->attach(Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']));
  $staff=User::factory()->create(['is_active'=>true]);
  $this->actingAs($admin)->postJson('/calendar/reminders',['subject_name'=>'Local fixture','user_ids'=>[$staff->id],'note'=>'Lifecycle fixture','date'=>'2026-12-15','time'=>'10:00'])->assertRedirect();
  $id=DB::table('calendar_reminders')->value('id');
  $this->assertDatabaseCount('workspace_announcements',1);
  $this->actingAs($staff)->postJson("/calendar/reminders/$id/complete")->assertUnprocessable();
  $this->artisan('workspace:task-reminders')->assertSuccessful();
  $this->assertDatabaseCount('workspace_announcements',1);
  $this->travelTo(\Carbon\Carbon::parse('2026-12-15 09:30:00','Asia/Baghdad'));
  $this->artisan('workspace:task-reminders')->assertSuccessful();
  $this->artisan('workspace:task-reminders')->assertSuccessful();
  $this->assertDatabaseCount('workspace_announcements',2);
  $this->travelTo(\Carbon\Carbon::parse('2026-12-15 10:00:01','Asia/Baghdad'));
  $this->actingAs($staff)->postJson("/calendar/reminders/$id/complete")->assertRedirect();
  $this->assertDatabaseCount('workspace_announcements',3);
  $this->assertDatabaseCount('calendar_reminders',0);
  $this->assertSame([$staff->id],DB::table('workspace_announcement_recipients')->distinct()->pluck('user_id')->all());
 }
}
