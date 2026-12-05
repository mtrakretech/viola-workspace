<?php
namespace Tests\Feature;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Models\User;
use App\Models\Role;
use App\Models\Setting;
use App\Support\DailyStaffNotifications;
use Illuminate\Support\Facades\DB;
class DailyStaffNotificationsTest extends TestCase {
 use RefreshDatabase;
 public function test_schedule_is_role_scoped_once_daily_and_can_be_disabled(): void {
  config(['services.workspace_support.staff_automation' => true]);
  $admin=User::factory()->create(['is_active'=>true]);$admin->roles()->attach(Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']));
  $staff=User::factory()->create(['is_active'=>true]);$staff->roles()->attach(Role::firstOrCreate(['slug'=>'viola-staff'],['name'=>'Viola Staff']));
  $this->travelTo(\Carbon\Carbon::parse('2026-12-02 10:10:00','Asia/Baghdad'));
  $this->assertSame(1,DailyStaffNotifications::run());$this->assertSame(0,DailyStaffNotifications::run());
  $this->assertDatabaseCount('workspace_announcement_recipients',1);$this->assertDatabaseHas('workspace_announcement_recipients',['user_id'=>$staff->id]);
  $templates=DailyStaffNotifications::defaults();$templates[0]['enabled']=false;
  $this->actingAs($staff)->postJson('/workspace/notifications/daily-settings',['templates'=>$templates])->assertForbidden();
  $this->actingAs($admin)->postJson('/workspace/notifications/daily-settings',['templates'=>$templates])->assertOk();
  $this->travelTo(\Carbon\Carbon::parse('2026-12-03 10:10:00','Asia/Baghdad'));$this->assertSame(0,DailyStaffNotifications::run());
 }
}
