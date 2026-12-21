<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_page_is_displayed(): void
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->get('/profile');

        $response->assertOk();
    }

    public function test_user_can_upload_a_profile_picture_and_see_it_in_shared_profile_data(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();

        $this->actingAs($user)->post('/profile/avatar', [
            'avatar' => UploadedFile::fake()->image('profile.png'),
        ])->assertSessionHasNoErrors()->assertRedirect('/profile');

        $user->refresh();
        Storage::disk('public')->assertExists($user->avatar);
        $this->getJson('/workspace/session')->assertOk()->assertJsonPath('user.avatar_url', preg_replace('#/storage$#', '', (string) config('filesystems.disks.public.url')).'/workspace/avatars/'.basename($user->avatar));
        $this->get('/workspace/avatars/'.basename($user->avatar))->assertOk(); // the small copy is served
        $this->get('/profile')->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.avatar_url', preg_replace('#/storage$#', '', (string) config('filesystems.disks.public.url')).'/workspace/avatars/'.basename($user->avatar)));
    }

    public function test_client_and_production_accounts_can_manage_their_own_profile_picture(): void
    {
        Storage::fake('public');

        foreach (['client', 'production-team'] as $roleSlug) {
            $user = User::factory()->create();
            $user->roles()->attach(Role::where('slug', $roleSlug)->firstOrFail());

            $this->actingAs($user)->get('/profile')->assertOk();
            $this->post('/profile/avatar', [
                'avatar' => UploadedFile::fake()->image($roleSlug.'.png'),
            ])->assertSessionHasNoErrors()->assertRedirect('/profile');

            Storage::disk('public')->assertExists($user->fresh()->avatar);
        }
    }

    public function test_profile_information_can_be_updated(): void
    {
        $user = User::factory()->create();
        Cache::put('profile-email:'.$user->id, ['email' => 'test@example.com', 'current' => $user->email, 'hash' => Hash::make('123456'), 'attempts' => 0, 'expires' => time() + 600], 600);

        $response = $this
            ->actingAs($user)
            ->patch('/profile', [
                'name' => 'Test User',
                'email' => 'test@example.com',
                'email_code' => '123456',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profile');

        $user->refresh();

        $this->assertSame('Test User', $user->name);
        $this->assertSame('test@example.com', $user->email);
        $this->assertNull($user->email_verified_at);
        $this->assertNull(Cache::get('profile-email:'.$user->id));
    }

    public function test_email_is_normalized_before_profile_validation(): void
    {
        $user = User::factory()->create(['email' => 'same@example.com']);
        $this->actingAs($user)->postJson('/workspace/profile', ['name' => $user->name, 'email' => ' SAME@EXAMPLE.COM '])->assertOk();
        $this->assertSame('same@example.com', $user->fresh()->email);
    }

    public function test_failed_code_delivery_does_not_create_a_challenge(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->postJson('/workspace/profile/email-code', ['email' => 'new@example.com'])
            ->assertStatus(503)->assertJsonPath('message', 'The verification email could not be sent. Please try again later.');
        $this->assertNull(Cache::get('profile-email:'.$user->id));
    }

    public function test_email_change_requires_a_code_and_keeps_the_original_email(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->postJson('/workspace/profile', ['name' => $user->name, 'email' => 'changed@example.com'])->assertStatus(422);
        $this->assertSame($user->email, $user->fresh()->email);
    }

    public function test_email_code_is_bound_to_the_destination_and_has_an_attempt_limit(): void
    {
        $user = User::factory()->create();
        $key = 'profile-email:'.$user->id;
        Cache::put($key, ['email' => 'changed@example.com', 'current' => $user->email, 'hash' => Hash::make('123456'), 'attempts' => 0, 'expires' => time() + 600], 600);
        $this->actingAs($user)->postJson('/workspace/profile', ['name' => $user->name, 'email' => 'other@example.com', 'email_code' => '123456'])->assertStatus(422);
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/workspace/profile', ['name' => $user->name, 'email' => 'changed@example.com', 'email_code' => '999999'])->assertStatus(422);
        }
        $this->postJson('/workspace/profile', ['name' => $user->name, 'email' => 'changed@example.com', 'email_code' => '123456'])->assertStatus(422);
        $this->assertSame($user->email, $user->fresh()->email);
    }

    public function test_expired_email_codes_are_rejected(): void
    {
        $user = User::factory()->create();
        Cache::put('profile-email:'.$user->id, ['email' => 'changed@example.com', 'current' => $user->email, 'hash' => Hash::make('123456'), 'attempts' => 0, 'expires' => time() - 1], 600);
        $this->actingAs($user)->postJson('/workspace/profile', ['name' => $user->name, 'email' => 'changed@example.com', 'email_code' => '123456'])->assertStatus(422);
        $this->assertSame($user->email, $user->fresh()->email);
    }

    public function test_email_verification_status_is_unchanged_when_the_email_address_is_unchanged(): void
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->patch('/profile', [
                'name' => 'Test User',
                'email' => $user->email,
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profile');

        $this->assertNotNull($user->refresh()->email_verified_at);
    }

    public function test_user_can_delete_their_account(): void
    {
        $user = User::factory()->create();
        $role = Role::create([
            'name' => 'Super Admin',
            'slug' => 'super-admin',
            'description' => 'Full access',
        ]);
        $user->roles()->attach($role);

        $response = $this
            ->actingAs($user)
            ->delete('/profile', [
                'password' => 'password',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/');

        $this->assertGuest();
        $this->assertNull($user->fresh());
    }

    public function test_correct_password_must_be_provided_to_delete_account(): void
    {
        $user = User::factory()->create();
        $role = Role::create([
            'name' => 'Super Admin',
            'slug' => 'super-admin',
            'description' => 'Full access',
        ]);
        $user->roles()->attach($role);

        $response = $this
            ->actingAs($user)
            ->from('/profile')
            ->delete('/profile', [
                'password' => 'wrong-password',
            ]);

        $response
            ->assertSessionHasErrors('password')
            ->assertRedirect('/profile');

        $this->assertNotNull($user->fresh());
    }

    public function test_non_super_admin_cannot_delete_their_account(): void
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->delete('/profile', [
                'password' => 'password',
            ]);

        $response->assertForbidden();
        $this->assertNotNull($user->fresh());
    }
}
