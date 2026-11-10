<?php
namespace Tests\Feature;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Cache,Hash};
use App\Models\User;
class WorkspaceSignupSecurityTest extends TestCase {
 use RefreshDatabase;
 public function test_mail_admin_requires_authentication(): void { $this->getJson('/workspace/mail-settings')->assertUnauthorized(); }
 public function test_invalid_code_cannot_create_account(): void { $this->postJson('/workspace/signup/verify',['code'=>'1234'])->assertStatus(422); $this->assertDatabaseCount('users',0); }
 public function test_inactive_account_cannot_sign_in(): void { User::factory()->create(['email'=>'pending@example.com','password'=>Hash::make('StrongPassword123'),'is_active'=>false]); $this->postJson('/workspace/login',['email'=>'pending@example.com','password'=>'StrongPassword123'])->assertForbidden(); $this->assertGuest(); }
 public function test_recovery_does_not_disclose_account_existence(): void { $this->postJson('/workspace/recovery',['email'=>'missing@example.com'])->assertOk()->assertJson(['message'=>'If this active account exists, a code has been emailed.']); }
 public function test_password_reset_requires_valid_code(): void { $this->postJson('/workspace/recovery/reset',['code'=>'1234','password'=>'StrongPassword123','password_confirmation'=>'StrongPassword123'])->assertStatus(422); }
 public function test_valid_signup_creates_inactive_verified_account(): void {
  $this->withSession(['test'=>true]);
  $this->withCookie(config('session.cookie'), session()->getId());
  $key='signup:'.hash('sha256',session()->getId());
  Cache::put($key,['name'=>'New user','email'=>'new@example.com','password'=>Hash::make('StrongPassword123'),'code'=>Hash::make('6543'),'expires'=>time()+600,'attempts'=>0],600);
   $request=\Illuminate\Http\Request::create('/workspace/signup/verify','POST',['code'=>'6543']);
  $request->setLaravelSession(session()->driver());
  $this->assertEquals(200,app(\App\Http\Controllers\WorkspaceSignupController::class)->verify($request)->status());
  $this->assertDatabaseHas('users',['email'=>'new@example.com','is_active'=>false]);
  $this->assertNotNull(User::where('email','new@example.com')->first()->email_verified_at);
  $this->postJson('/workspace/signup/verify',['code'=>'6543'])->assertStatus(422);
 }
 public function test_non_admin_cannot_read_or_change_mail_settings(): void {
  $u=User::factory()->create(['is_active'=>true]);
  $this->actingAs($u)->getJson('/workspace/mail-settings')->assertForbidden();
  $this->actingAs($u)->postJson('/workspace/mail-settings',[])->assertForbidden();
  $this->actingAs($u)->postJson('/workspace/mail-settings/test',['email'=>'test@example.com'])->assertForbidden();
 }
 public function test_valid_recovery_changes_password_and_consumes_code(): void {
  $u=User::factory()->create(['is_active'=>true]);
  $this->withSession(['test'=>true]);
  $key='recovery:'.hash('sha256',session()->getId());
  Cache::put($key,['id'=>$u->id,'code'=>Hash::make('6543'),'expires'=>time()+600,'attempts'=>0],600);
  $r=\Illuminate\Http\Request::create('/workspace/recovery/reset','POST',['code'=>'6543','password'=>'NewPassword123','password_confirmation'=>'NewPassword123']);
  $r->setLaravelSession(session()->driver());
  $this->assertEquals(200,app(\App\Http\Controllers\WorkspaceRecoveryController::class)->reset($r)->status());
  $this->assertTrue(Hash::check('NewPassword123',$u->fresh()->password));
  $this->assertNull(Cache::get($key));
 }
 public function test_login_locks_after_six_failures_and_recovers_after_five_minutes(): void {
  User::factory()->create(['email'=>'lock@example.com','password'=>Hash::make('CorrectPassword123'),'is_active'=>true]);
  for($i=0;$i<6;$i++) $this->postJson('/workspace/login',['email'=>'lock@example.com','password'=>'wrong'])->assertStatus(422);
  $this->postJson('/workspace/login',['email'=>'lock@example.com','password'=>'CorrectPassword123'])->assertStatus(422);
  $this->travel(301)->seconds();
  $this->postJson('/workspace/login',['email'=>'lock@example.com','password'=>'CorrectPassword123'])->assertOk();
 }
}
