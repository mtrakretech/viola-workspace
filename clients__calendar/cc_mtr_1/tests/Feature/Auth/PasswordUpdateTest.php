<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PasswordUpdateTest extends TestCase
{
    use RefreshDatabase;

    public function test_password_can_be_updated(): void
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->from('/profile')
            ->put('/password', [
                'current_password' => 'password',
                'password' => 'hello',
                'password_confirmation' => 'hello',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/profile');

        $this->assertTrue(Hash::check('hello', $user->refresh()->password));
    }

    public function test_correct_password_must_be_provided_to_update_password(): void
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->from('/profile')
            ->put('/password', [
                'current_password' => 'wrong-password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ]);

        $response
            ->assertSessionHasErrors('current_password')
            ->assertRedirect('/profile');
    }
    public function test_workspace_password_validation_and_success_return_json(): void
    {
        $user = User::factory()->create();
        $payload = [
            'current_password' => 'incorrect',
            'password' => 'updated-password',
            'password_confirmation' => 'updated-password',
        ];

        $this->actingAs($user)->postJson('/workspace/password', $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('current_password');
        $this->assertTrue(Hash::check('password', $user->refresh()->password));

        $payload['current_password'] = 'password';
        $this->postJson('/workspace/password', $payload)->assertOk()->assertExactJson(['ok' => true]);
        $this->assertTrue(Hash::check('updated-password', $user->refresh()->password));
    }
}
