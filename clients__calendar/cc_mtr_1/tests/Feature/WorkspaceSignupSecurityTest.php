<?php
namespace Tests\Feature;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Cache,Hash};
use App\Models\User;
class WorkspaceSignupSecurityTest extends TestCase {
 use RefreshDatabase;
 public function test_approved_session_preserves_identity(): void {
  $user=User::factory()->create(['is_active'=>true,'email_verified_at'=>now(),'avatar'=>'avatars/test.jpg']);
  $this->actingAs($user)->getJson('/workspace/session')->assertOk()->assertHeader('Cache-Control','no-store, private')->assertJsonPath('pendingUser.name',$user->name)->assertJsonPath('pendingUser.avatar_url',$user->avatar_url)->assertJsonPath('user.id',$user->id);
 }

 public function test_mail_admin_requires_authentication(): void { $this->getJson('/workspace/mail-settings')->assertUnauthorized(); }
 public function test_mail_settings_cannot_change_the_signup_role(): void {
  $role=\App\Models\Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']);
  $admin=User::factory()->create(['is_active'=>true]); $admin->roles()->attach($role);
  $settings=\App\Services\WorkspaceMail::settings();
  $settings=array_merge($settings,['host'=>'smtp.example.com','port'=>587,'username'=>'workspace','from'=>'workspace@example.com','default_role'=>$role->id,'selected'=>0,'templates'=>[['name'=>'Verification','subject'=>'Your code','body'=>'Code: {{code}}']]]);
  $this->actingAs($admin)->postJson('/workspace/mail-settings',$settings)->assertOk();
  $clientRole=\App\Models\Role::where('slug','client')->firstOrFail();
  $this->getJson('/workspace/mail-settings')->assertOk()->assertJsonPath('settings.default_role',$clientRole->id);
 }
 public function test_approval_requests_include_applicant_profile_photo_for_administrators(): void {
  $role=\App\Models\Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']);
  $admin=User::factory()->create(['is_active'=>true]); $admin->roles()->attach($role);
  $applicant=User::factory()->create(['name'=>'Applicant','avatar'=>'avatars/profile.jpg','is_active'=>false,'signup_pending'=>true,'email_verified_at'=>now()]);
  $this->actingAs($admin)->getJson('/workspace/approval-requests')->assertOk()->assertJsonPath('users.0.id',$applicant->id)->assertJsonPath('users.0.avatar_url',$applicant->avatar_url);
 }
 public function test_signup_accepts_a_simple_password(): void {
  $settings=\App\Services\WorkspaceMail::settings();
  $settings['from']='workspace@example.com'; $settings['password']='test';
  \Illuminate\Support\Facades\DB::table('workspace_mail_settings')->insert(['encrypted_data'=>\Illuminate\Support\Facades\Crypt::encryptString(json_encode($settings))]);
  $mailer=\Mockery::mock(); $mailer->shouldReceive('send')->once()->with(\Mockery::on(fn($views) => str_contains((string)$views['html'], 'VIOLA WORKSPACE') && str_contains((string)$views['html'], 'New user') && str_contains((string)$views['text'], 'your code')), [], \Mockery::type('Closure'));
  \Illuminate\Support\Facades\Mail::shouldReceive('build')->once()->andReturn($mailer);
  $this->postJson('/workspace/signup',['name'=>'New user','email'=>'new@example.com','password'=>'hello','password_confirmation'=>'hello'])->assertOk();
 }
 public function test_invalid_code_cannot_create_account(): void { $this->post('/workspace/signup/verify',['code'=>'1234','avatar'=>\Illuminate\Http\UploadedFile::fake()->image('avatar.jpg')],['Accept'=>'application/json'])->assertStatus(422); $this->assertDatabaseCount('users',0); }
 public function test_inactive_account_cannot_sign_in(): void { User::factory()->create(['email'=>'pending@example.com','password'=>Hash::make('StrongPassword123'),'is_active'=>false]); $this->postJson('/workspace/login',['email'=>'pending@example.com','password'=>'StrongPassword123'])->assertForbidden(); $this->assertGuest(); }
 public function test_verified_pending_user_can_return_to_approval_screen(): void {
  $user=User::factory()->create(['email'=>'returning@example.com','password'=>Hash::make('StrongPassword123'),'name'=>'Returning user','avatar'=>'avatars/profile.jpg','is_active'=>false,'signup_pending'=>true,'email_verified_at'=>now()]);
  $this->postJson('/workspace/login',['email'=>$user->email,'password'=>'StrongPassword123'])->assertOk()->assertJsonPath('pending',true);
  $this->getJson('/workspace/session')->assertOk()->assertJsonPath('pending',true)->assertJsonPath('pendingUser.name','Returning user')->assertJsonPath('pendingUser.avatar_url',$user->avatar_url);
 }
 public function test_recovery_does_not_disclose_account_existence(): void { $this->postJson('/workspace/recovery',['email'=>'missing@example.com'])->assertOk()->assertJson(['message'=>'If this active account exists, a code has been emailed.']); }
 public function test_password_reset_requires_valid_code(): void { $this->postJson('/workspace/recovery/reset',['code'=>'1234','password'=>'StrongPassword123','password_confirmation'=>'StrongPassword123'])->assertStatus(422); }
 public function test_valid_signup_creates_inactive_verified_account(): void {
  \Illuminate\Support\Facades\Storage::fake('public');
  $this->withSession(['test'=>true]);
  $this->withCookie(config('session.cookie'), session()->getId());
  $key='signup:'.hash('sha256',session()->getId());
  Cache::put($key,['name'=>'New user','email'=>'new@example.com','password'=>Hash::make('StrongPassword123'),'code'=>Hash::make('6543'),'expires'=>time()+600,'attempts'=>0],600);
   $request=\Illuminate\Http\Request::create('/workspace/signup/verify','POST',['code'=>'6543'],[],['avatar'=>\Illuminate\Http\UploadedFile::fake()->image('avatar.jpg')]);
  $request->setLaravelSession(session()->driver());
  $this->assertEquals(200,app(\App\Http\Controllers\WorkspaceSignupController::class)->verify($request)->status());
  $this->assertDatabaseHas('users',['email'=>'new@example.com','is_active'=>false]);
  $created = User::where('email','new@example.com')->firstOrFail();
  $this->assertNotNull($created->email_verified_at);
  $this->assertSame(['client'], $created->roles()->pluck('slug')->all());
  $this->post('/workspace/signup/verify',['code'=>'6543','avatar'=>\Illuminate\Http\UploadedFile::fake()->image('avatar.jpg')],['Accept'=>'application/json'])->assertStatus(422);
 }
 public function test_signup_verification_requires_a_profile_photo(): void {
  $this->withSession(['test'=>true]);
  $key='signup:'.hash('sha256',session()->getId());
  Cache::put($key,['name'=>'New user','email'=>'new@example.com','password'=>Hash::make('StrongPassword123'),'code'=>Hash::make('6543'),'expires'=>time()+600,'attempts'=>0],600);
  $this->postJson('/workspace/signup/verify',['code'=>'6543'])->assertUnprocessable()->assertJsonValidationErrors('avatar');
  $this->assertDatabaseMissing('users',['email'=>'new@example.com']);
 }
 public function test_signup_verification_saves_the_selected_profile_photo(): void {
  \Illuminate\Support\Facades\Storage::fake('public');
  $this->withSession(['test'=>true]);
  $key='signup:'.hash('sha256',session()->getId());
  Cache::put($key,['name'=>'Photo user','email'=>'photo@example.com','password'=>Hash::make('StrongPassword123'),'code'=>Hash::make('6543'),'expires'=>time()+600,'attempts'=>0],600);
  $request=\Illuminate\Http\Request::create('/workspace/signup/verify','POST',['code'=>'6543'],[],['avatar'=>\Illuminate\Http\UploadedFile::fake()->image('avatar.jpg')]);
  $request->setLaravelSession(session()->driver());
  $this->assertEquals(200,app(\App\Http\Controllers\WorkspaceSignupController::class)->verify($request)->status());
  $user=User::where('email','photo@example.com')->firstOrFail();
  $this->assertNotEmpty($user->avatar);
  \Illuminate\Support\Facades\Storage::disk('public')->assertExists($user->avatar);
  $this->assertSame($user->id,session()->get('workspace_pending_user'));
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
  $r=\Illuminate\Http\Request::create('/workspace/recovery/reset','POST',['code'=>'6543','password'=>'hello','password_confirmation'=>'hello']);
  $r->setLaravelSession(session()->driver());
  $this->assertEquals(200,app(\App\Http\Controllers\WorkspaceRecoveryController::class)->reset($r)->status());
  $this->assertTrue(Hash::check('hello',$u->fresh()->password));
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
