<?php
namespace Tests\Feature;
use App\Models\{User,Role};
use App\Services\PostedWorkNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;
class PostedWorkNotificationTest extends TestCase {
 use RefreshDatabase;
 public function test_only_active_viola_staff_receive_one_notice_per_work_item_even_on_friday(): void {
  $this->travelTo(\Carbon\Carbon::parse('2026-12-18 12:00','Asia/Baghdad'));
  $actor=User::factory()->create(['is_active'=>true]);
  $role=Role::firstOrCreate(['slug'=>'viola-staff'],['name'=>'Viola Staff']);
  $staff=User::factory()->create(['is_active'=>true]);$staff->roles()->attach($role);
  $inactive=User::factory()->create(['is_active'=>false]);$inactive->roles()->attach($role);
  $client=User::factory()->create(['is_active'=>true]);$client->roles()->attach($role);$client->roles()->attach(Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
  foreach(range(1,2) as $_) DB::transaction(fn()=>PostedWorkNotification::send($actor,'task-1','Fixture client','/clients-calendar/calendar?date=2026-12-18'));
  $this->assertDatabaseCount('workspace_announcements',1);
  $notice=DB::table('workspace_announcements')->first();
  $this->assertSame('🎨 دیزاین پۆست کرا',$notice->title);
  $this->assertStringContainsString('پۆست کرا.',$notice->body);
  $this->assertSame([$staff->id],DB::table('workspace_announcement_recipients')->pluck('user_id')->all());
 }
}
