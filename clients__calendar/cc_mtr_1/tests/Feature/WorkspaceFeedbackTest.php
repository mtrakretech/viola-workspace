<?php
namespace Tests\Feature;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkspaceFeedbackTest extends TestCase
{
    use RefreshDatabase;

    public function test_rating_is_once_per_user_including_private_ratings(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $data = ['rating' => 4, 'message' => 'Useful workspace', 'share_publicly' => false];
        $this->postJson('/workspace/feedback', $data)->assertUnauthorized();
        $this->actingAs($user)->getJson('/workspace/feedback')->assertJsonPath('has_submitted', false);
        $this->postJson('/workspace/feedback', array_merge($data, ['rating' => 6]))->assertUnprocessable();
        $this->postJson('/workspace/feedback', $data)->assertCreated();
        $this->postJson('/workspace/feedback', array_merge($data, ['rating' => 1]))->assertCreated();
        $this->getJson('/workspace/feedback')->assertJsonPath('has_submitted', true)->assertJsonPath('own_rating.rating', 1)->assertJsonPath('own_rating.message', 'Useful workspace')->assertJsonCount(0, 'items');
        $this->assertDatabaseCount('workspace_feedback', 1);
        $this->assertDatabaseHas('workspace_feedback', ['user_id' => $user->id, 'rating' => 1]);
        $other = User::factory()->create(['is_active' => true]);
        $this->actingAs($other)->postJson('/workspace/feedback', $data)->assertCreated();
        $this->assertDatabaseCount('workspace_feedback', 2);
    }
}
