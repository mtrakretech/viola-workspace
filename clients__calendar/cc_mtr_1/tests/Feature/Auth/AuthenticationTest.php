<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use Illuminate\Support\Facades\Auth;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered(): void
    {
        $response = $this->get('/login');

        $response->assertStatus(200);
    }

    public function test_users_can_authenticate_using_the_login_screen(): void
    {
        $user = User::factory()->create();

        $response = $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_users_can_not_authenticate_with_invalid_password(): void
    {
        $user = User::factory()->create();

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post('/logout');

        $this->assertGuest();
        $response->assertRedirect('/');
    }

    public function test_remember_me_issues_a_persistent_http_only_cookie(): void
    {
        $user = User::factory()->create();
        $response = $this->post('/login', ['email' => $user->email, 'password' => 'password', 'remember' => true]);
        $cookieName = Auth::guard('web')->getRecallerName();
        $response->assertCookie($cookieName);
        $cookie = collect($response->headers->getCookies())->first(fn ($cookie) => $cookie->getName() === $cookieName);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertGreaterThan(time() + 86400, $cookie->getExpiresTime());
        $this->assertNotEmpty($user->fresh()->remember_token);
        $this->get('/login')->assertRedirect('/dashboard');
        $token = $user->fresh()->remember_token;
        $this->withUnencryptedCookie($cookieName, $cookie->getValue())->post('/logout')->assertCookieExpired($cookieName);
        $this->assertNotSame($token, $user->fresh()->remember_token);
    }

    public function test_unchecked_remember_me_does_not_issue_a_recaller_cookie(): void
    {
        $user = User::factory()->create();
        $this->post('/login', ['email' => $user->email, 'password' => 'password', 'remember' => false])
            ->assertCookieMissing(Auth::guard('web')->getRecallerName());
        $this->assertAuthenticated();
    }
}
