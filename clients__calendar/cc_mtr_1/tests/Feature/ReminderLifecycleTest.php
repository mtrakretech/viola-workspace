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
 public function test_unfinished_reminder_asks_again_every_hour_from_two_hours_late_until_done(): void {
  \Illuminate\Support\Facades\Queue::fake();
  $at=fn(string $time)=>$this->travelTo(\Carbon\Carbon::parse('2026-12-15 '.$time,'Asia/Baghdad'));
  $run=function(){ $this->artisan('workspace:task-reminders')->assertSuccessful(); $this->artisan('workspace:task-reminders')->assertSuccessful(); };
  $late=fn(User $user)=>DB::table('workspace_announcements as a')->join('workspace_announcement_recipients as r','r.announcement_id','=','a.id')->where('r.user_id',$user->id)->where('a.action_url','like','%#reminder-overdue')->orderBy('a.id')->pluck('a.body');
  $at('09:00:00');
  $admin=User::factory()->create(['is_active'=>true]);
  $admin->roles()->attach(Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']));
  [$slow,$quick]=User::factory()->count(2)->create(['is_active'=>true]);
  DB::table('workspace_push_keys')->insert(['id'=>1,'public_key'=>'test','private_key'=>'test','subject'=>'mailto:test@example.com']);
  DB::table('workspace_push_subscriptions')->insert(['user_id'=>$slow->id,'endpoint_hash'=>str_repeat('a',64),'subscription'=>'test']);
  $this->actingAs($admin)->postJson('/calendar/reminders',['subject_name'=>'Zak Music','user_ids'=>[$slow->id,$quick->id],'note'=>'Send the video','date'=>'2026-12-15','time'=>'10:00'])->assertRedirect();
  $id=fn(User $user)=>DB::table('calendar_reminders')->where('user_id',$user->id)->value('id');
  $at('09:30:00'); $run();
  $at('10:05:00'); $this->actingAs($quick)->postJson('/calendar/reminders/'.$id($quick).'/complete')->assertRedirect();
  $at('11:59:59'); $run(); $this->assertCount(0,$late($slow));
  $at('12:00:00'); $run(); $this->assertCount(1,$late($slow));
  $at('12:59:59'); $run(); $this->assertCount(1,$late($slow));
  $at('13:00:00'); $run(); $this->assertCount(2,$late($slow));
  $this->assertSame('ئەگەر تەواوت کردووە، تکایە Done دابگرە ✅',preg_replace('/[\x{200F}\x{2066}-\x{2069}]/u','',$late($slow)[1]));
  $this->assertDatabaseHas('workspace_announcements',['title'=>'⏰ ڕیمایندەرەکەت تەواو نەکراوە']);
  $this->assertCount(0,$late($quick)); $this->assertCount(0,$late($admin));
  // Heads-up, created notice and the two late ones reach the phone.
  \Illuminate\Support\Facades\Queue::assertPushed(\App\Jobs\DeliverWorkspaceWebPush::class,4);
  $at('13:30:00'); $this->actingAs($slow)->postJson('/calendar/reminders/'.$id($slow).'/complete')->assertRedirect();
  $at('15:00:00'); $run(); $this->assertCount(2,$late($slow));
 }
}
