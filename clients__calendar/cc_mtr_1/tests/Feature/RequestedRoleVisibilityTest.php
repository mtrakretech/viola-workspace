<?php
namespace Tests\Feature;
use App\Models\{User,Role,Client};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class RequestedRoleVisibilityTest extends TestCase {
 use RefreshDatabase;
 private function account(string $role): User {
  $u=User::factory()->create(['is_active'=>true]);
  $u->roles()->attach(Role::firstOrCreate(['slug'=>$role],['name'=>$role]));
  return $u;
 }
 public function test_client_scope_does_not_expand_when_staff_role_is_also_assigned(): void {
  $own=Client::create(['name'=>'Own','is_active'=>true]);
  Client::create(['name'=>'Other','is_active'=>true]);
  $u=$this->account('client');
  $u->roles()->attach(Role::firstOrCreate(['slug'=>'viola-staff'],['name'=>'Staff']));
  $u->workspaceClientAssignments()->attach($own);
  $this->assertSame([$own->id],$u->workspaceClients()->pluck('id')->all());
  $this->actingAs($u)->get('/production-team')->assertForbidden();
  $this->get('/spaces')->assertForbidden();
 }
 public function test_staff_has_shared_tools_without_administrative_grants(): void {
  $u=$this->account('viola-staff');
  foreach(['workspace-spaces','workspace-inspiration','workspace-reports-view','workspace-search'] as $permission) $this->assertTrue($u->hasPermission($permission));
  $this->assertFalse($u->hasPermission('manage-roles'));
  $this->actingAs($u)->get('/spaces')->assertOk();
 }
 public function test_notes_are_available_to_clients_and_isolated_per_account(): void {
  $a=$this->account('client');$b=$this->account('client');
  $id='123e4567-e89b-42d3-a456-426614174000';
  $this->actingAs($a)->postJson('/workspace/notes',['notes'=>[['id'=>$id,'title'=>'Private','body'=>'Secret','updatedAt'=>now()->toIso8601String()]]])->assertSuccessful();
  $this->actingAs($b)->getJson('/workspace/notes')->assertOk()->assertDontSee('Secret');
 }

 public function test_notifications_keep_multiple_devices_and_require_explicit_account_switch(): void {
  $a=$this->account('client'); $b=$this->account('client');
  \Illuminate\Support\Facades\DB::table('workspace_push_keys')->insert(['id'=>1,'public_key'=>'test','private_key'=>'test','subject'=>'mailto:test@example.com']);
  $payload=['endpoint'=>'https://fcm.googleapis.com/fcm/send/device-first','keys'=>['p256dh'=>str_repeat('A',87),'auth'=>str_repeat('B',22)]];
  $this->actingAs($a)->postJson('/workspace/notifications/push/subscribe',$payload)->assertOk();
  $second=array_merge($payload,['endpoint'=>'https://fcm.googleapis.com/fcm/send/device-second']);
  $this->postJson('/workspace/notifications/push/subscribe',$second)->assertOk();
  $this->assertDatabaseCount('workspace_push_subscriptions',2);
  $this->actingAs($b)->postJson('/workspace/notifications/push/subscribe',$payload)->assertStatus(409);
  $this->postJson('/workspace/notifications/push/subscribe',array_merge($payload,['replace_device'=>true]))->assertOk();
  $this->assertDatabaseHas('workspace_push_subscriptions',['user_id'=>$a->id,'endpoint_hash'=>hash('sha256',$second['endpoint'])]);
  $this->assertDatabaseHas('workspace_push_subscriptions',['user_id'=>$b->id,'endpoint_hash'=>hash('sha256',$payload['endpoint'])]);
 }
}
