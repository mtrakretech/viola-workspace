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
    public function test_feed_shows_only_latest_rating_without_deleting_history(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $rows = collect([2, 5])->map(fn ($rating) => ['user_id' => $user->id, 'rating' => $rating, 'message' => 'Existing feedback', 'share_publicly' => true, 'created_at' => now(), 'updated_at' => now()])->all();
        \Illuminate\Support\Facades\DB::table('workspace_feedback')->insert($rows);
        $this->actingAs($user)->getJson('/workspace/feedback')->assertOk()->assertJsonCount(1, 'items')->assertJsonPath('items.0.rating', 5)->assertJsonPath('own_rating.rating', 5);
        $this->postJson('/workspace/feedback', ['rating' => 4, 'message' => 'Updated feedback', 'share_publicly' => true])->assertCreated();
        $this->getJson('/workspace/feedback')->assertJsonCount(1, 'items')->assertJsonPath('items.0.rating', 4);
        $this->assertDatabaseCount('workspace_feedback', 2);
    }
    public function test_users_can_delete_only_their_own_feedback(): void
    {
        $user = \App\Models\User::factory()->create(['is_active' => true]);
        $other = \App\Models\User::factory()->create(['is_active' => true]);
        foreach ([$user, $other] as $author) {
            \Illuminate\Support\Facades\DB::table('workspace_feedback')->insert(['user_id' => $author->id, 'rating' => 5, 'message' => 'Test feedback', 'share_publicly' => true, 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->postJson('/workspace/feedback/delete')->assertUnauthorized();
        $this->actingAs($user)->postJson('/workspace/feedback/delete')->assertOk();
        $this->assertDatabaseMissing('workspace_feedback', ['user_id' => $user->id]);
        $this->assertDatabaseHas('workspace_feedback', ['user_id' => $other->id]);
        $this->getJson('/workspace/feedback')->assertJsonPath('has_submitted', false);
    }
}
