<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class WorkspacePasswordChangeTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_member_can_change_password_from_workspace_settings(): void
    {
        $user = User::factory()->create(['password' => Hash::make('old-secret-123')]);
        $response = $this->actingAs($user)->postJson('/workspace/password', [
            'current_password' => 'old-secret-123',
            'password' => 'new-secret-456',
            'password_confirmation' => 'new-secret-456',
        ]);
        $response->assertOk()->assertJson(['ok' => true]);
        $this->assertTrue(Hash::check('new-secret-456', $user->fresh()->password));
        // The session that changed the password stays signed in.
        $this->getJson('/workspace/session')->assertOk();
    }

    public function test_wrong_current_password_gets_a_clear_message(): void
    {
        $user = User::factory()->create(['password' => Hash::make('old-secret-123')]);
        $this->actingAs($user)->postJson('/workspace/password', [
            'current_password' => 'nope', 'password' => 'new-secret-456', 'password_confirmation' => 'new-secret-456',
        ])->assertUnprocessable()->assertJsonValidationErrors('current_password');
    }
}
