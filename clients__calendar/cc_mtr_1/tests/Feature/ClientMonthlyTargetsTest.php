<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClientMonthlyTargetsTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::create(['name' => 'Super Admin', 'slug' => 'super-admin']));
        return $user;
    }

    private function client(): Client
    {
        return Client::create(['name' => 'Planning client', 'prepare_logo_path' => 'prepare.png', 'post_logo_path' => 'post.png', 'production_logo_path' => 'production.png', 'cgi_logo_path' => 'cgi.png']);
    }

    public function test_targets_default_to_zero_and_can_be_updated_without_creating_tasks(): void
    {
        $client = $this->client()->fresh();
        $this->assertSame(0, $client->monthly_reels);
        $this->actingAs($this->admin())->put('/clients/'.$client->id, ['monthly_reels' => 3, 'monthly_posts' => 6, 'monthly_stories' => 10])->assertSessionHasNoErrors();
        $client->refresh();
        $this->assertSame(3, $client->monthly_reels);
        $this->assertSame(6, $client->monthly_posts);
        $this->assertSame(10, $client->monthly_stories);
        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_targets_reject_negative_fractional_and_excessive_values(): void
    {
        $client = $this->client();
        $this->actingAs($this->admin())->put('/clients/'.$client->id, ['monthly_reels' => -1, 'monthly_posts' => 1.5, 'monthly_stories' => 10001])->assertSessionHasErrors(['monthly_reels', 'monthly_posts', 'monthly_stories']);
        $this->assertSame(0, $client->fresh()->monthly_posts);
    }

    public function test_omitting_targets_does_not_reset_existing_values(): void
    {
        $client = $this->client();
        $client->update(['monthly_posts' => 12]);
        $this->actingAs($this->admin())->put('/clients/'.$client->id, ['name' => 'Renamed client'])->assertSessionHasNoErrors();
        $this->assertSame(12, $client->fresh()->monthly_posts);
    }
}
