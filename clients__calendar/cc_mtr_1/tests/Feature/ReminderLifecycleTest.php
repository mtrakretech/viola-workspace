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
 public function test_nobody_is_asked_again_between_midnight_and_eight(): void {
  $at=fn(string $time)=>$this->travelTo(\Carbon\Carbon::parse($time,'Asia/Baghdad'));
  $run=function(){ $this->artisan('workspace:task-reminders')->assertSuccessful(); return DB::table('workspace_announcements')->where('action_url','like','%#reminder-overdue')->count(); };
  $at('2026-12-15 20:00:00'); $staff=User::factory()->create(['is_active'=>true]);
  $this->actingAs($staff)->postJson('/calendar/reminders',['subject_name'=>'Night','user_id'=>$staff->id,'note'=>'Late work','date'=>'2026-12-15','time'=>'21:00'])->assertRedirect();
  // A reminder set for the night itself still comes at its own time.
  $this->postJson('/calendar/reminders',['subject_name'=>'Early','user_id'=>$staff->id,'note'=>'Flight','date'=>'2026-12-16','time'=>'03:00'])->assertRedirect();
  $at('2026-12-15 20:45:00'); $this->assertSame(0,$run());
  $at('2026-12-15 23:59:00'); $this->assertSame(1,$run());
  $at('2026-12-16 02:35:00'); $this->assertSame(1,$run());
  $this->assertSame(2,DB::table('workspace_announcements')->where('action_url','like','%#reminder-due')->count());
  $at('2026-12-16 07:59:59'); $this->assertSame(1,$run());
  $at('2026-12-16 08:00:00'); $this->assertSame(3,$run());
 }
 public function test_history_keeps_who_set_and_finished_a_reminder_and_stays_private(): void {
  $this->travelTo(\Carbon\Carbon::parse('2026-12-15 09:00:00','Asia/Baghdad'));
  $admin=User::factory()->create(['is_active'=>true]); $admin->roles()->attach(Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']));
  [$staff,$other]=User::factory()->count(2)->create(['is_active'=>true]);
  foreach(['First','Second'] as $note) $this->actingAs($admin)->postJson('/calendar/reminders',['subject_name'=>'Zak','user_ids'=>[$staff->id],'note'=>$note,'date'=>'2026-12-15','time'=>'10:00'])->assertRedirect();
  $list=fn(User $user,string $query='')=>$this->actingAs($user)->getJson('/workspace/reminders'.$query);
  $this->assertSame(['upcoming','upcoming'],array_column($list($staff)->assertOk()->json('reminders'),'status'));
  $this->travelTo(\Carbon\Carbon::parse('2026-12-15 11:00:00','Asia/Baghdad'));
  $this->assertSame('waiting',$list($staff)->json('reminders.0.status'));
  [$first,$second]=DB::table('calendar_reminders')->orderBy('id')->pluck('id')->all();
  $this->actingAs($staff)->postJson("/calendar/reminders/$first/complete")->assertRedirect();
  $this->actingAs($admin)->deleteJson("/calendar/reminders/$second")->assertRedirect();
  $rows=collect($list($staff)->json('reminders'))->keyBy('note');
  $this->assertSame(['done',$admin->id,$staff->id],[$rows['First']['status'],$rows['First']['set_by']['id'],$rows['First']['closed_by']['id']]);
  $this->assertSame('2026-12-15T11:00:00+03:00',$rows['First']['closed_at']); $this->assertSame('2026-12-15T09:00:00+03:00',$rows['First']['set_at']);
  $this->assertSame(['removed',$admin->id],[$rows['Second']['status'],$rows['Second']['closed_by']['id']]);
  $list($admin)->assertJsonCount(2,'reminders'); $list($other)->assertJsonCount(0,'reminders');
  $list($other,'?user='.$staff->id)->assertForbidden(); $list($admin,'?user='.$staff->id)->assertOk()->assertJsonCount(2,'reminders');
 }
}
