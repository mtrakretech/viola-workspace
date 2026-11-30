<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class WorkspaceAuthTest extends TestCase
{
    use RefreshDatabase;

    private function endpoint(string $path): string
    {
        return '/'.trim(config('workspace.prefix').'/workspace/'.$path, '/');
    }

    public function test_guest_session_exposes_no_identity(): void
    {
        $this->getJson($this->endpoint('session'))->assertOk()->assertExactJson(['user' => null]);
    }

    public function test_login_uses_existing_password_and_logout_removes_session(): void
    {
        $user = User::factory()->create(['password' => Hash::make('workspace-test-password'), 'is_active' => true]);
        $this->postJson($this->endpoint('login'), ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
        $this->postJson($this->endpoint('login'), ['email' => $user->email, 'password' => 'workspace-test-password'])->assertOk();
        $this->getJson($this->endpoint('session'))->assertJsonPath('user.email', $user->email)->assertJsonMissingPath('user.password');
        $this->assertDatabaseHas('activity_logs', ['action' => 'auth.login', 'user_id' => $user->id]);
        $this->postJson($this->endpoint('logout'))->assertOk();
        $this->assertDatabaseHas('activity_logs', ['action' => 'auth.logout', 'user_id' => $user->id]);
        $this->getJson($this->endpoint('session'))->assertJsonPath('user', null);
    }

    public function test_remembered_login_restores_session_without_session_cookie(): void
    {
        $user = User::factory()->create(['password' => Hash::make('workspace-test-password'), 'is_active' => true]);
        $cookieName = auth()->guard('web')->getRecallerName();
        $login = $this->postJson($this->endpoint('login'), [
            'email' => $user->email,
            'password' => 'workspace-test-password',
            'remember' => true,
        ])->assertOk()->assertCookie($cookieName);
        $cookie = $login->getCookie($cookieName, decrypt: false);
        $this->assertGreaterThan(time(), $cookie->getExpiresTime());
        $this->assertTrue($cookie->isHttpOnly());

        session()->flush();
        auth()->forgetGuards();
        $this->withCredentials()->withUnencryptedCookie($cookieName, $cookie->getValue())
            ->getJson($this->endpoint('session'))->assertOk()->assertJsonPath('user.id', $user->id);

        $this->postJson($this->endpoint('logout'))->assertOk()->assertCookieExpired($cookieName);
        session()->flush();
        auth()->forgetGuards();
        $this->getJson($this->endpoint('session'))->assertJsonPath('user', null);
    }

    public function test_inactive_account_cannot_authenticate(): void
    {
        $user = User::factory()->create(['password' => Hash::make('workspace-test-password'), 'is_active' => false]);
        $this->postJson($this->endpoint('login'), ['email' => $user->email, 'password' => 'workspace-test-password'])->assertForbidden();
        $this->getJson($this->endpoint('session'))->assertJsonPath('user', null);
    }

    public function test_deactivated_session_loses_access(): void
    {
        $user = User::factory()->create(['is_active' => false]);
        $this->actingAs($user)->getJson($this->endpoint('session'))->assertUnauthorized();
    }
    public function test_only_super_admins_can_set_the_shared_card_order(): void
    {
        \Illuminate\Support\Facades\Storage::fake('local');
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(\App\Models\Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $staff = User::factory()->create(['is_active' => true]);
        $url = $this->endpoint('card-order');
        $this->getJson($url)->assertUnauthorized();
        $this->actingAs($admin)->getJson($url)->assertJsonPath('order', []);
        $this->postJson($url, ['order' => ['Notes', 'Inspiration']])->assertOk();
        $this->actingAs($staff)->getJson($url)->assertJsonPath('order', ['Notes', 'Inspiration']);
        $this->postJson($url, ['order' => []])->assertForbidden();
        $this->actingAs($admin)->postJson($url, ['order' => ['Notes', 'Notes']])->assertUnprocessable();
        $this->postJson($url, ['order' => []])->assertOk();
        $this->actingAs($staff)->getJson($url)->assertJsonPath('order', []);
    }

}
