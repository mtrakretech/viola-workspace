<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\ClientMonthlyTarget;
use App\Models\ProductionPlan;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClientReelsSyncTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::create(['name' => 'Super Admin', 'slug' => 'super-admin']));
        return $user;
    }

    private function client(int $reels): Client
    {
        return Client::create(['name' => 'Sync client', 'monthly_reels' => $reels, 'is_active' => true, 'prepare_logo_path' => 'a.png', 'post_logo_path' => 'b.png', 'production_logo_path' => 'c.png', 'cgi_logo_path' => 'd.png']);
    }

    private function plan(Client $client, string $month, int $source, ?int $override = null): ProductionPlan
    {
        return ProductionPlan::create(['client_id' => $client->id, 'month' => $month, 'source_count' => $source, 'override_count' => $override]);
    }

    public function test_changing_monthly_reels_updates_the_plans_that_follow_it(): void
    {
        $client = $this->client(10);
        $now = now()->format('Y-m');
        $follows = $this->plan($client, $now, 10);
        $manual = $this->plan($client, now()->addMonth()->format('Y-m'), 10, 12);
        $past = $this->plan($client, now()->subMonth()->format('Y-m'), 10);
        $special = now()->addMonths(2)->format('Y-m');
        ClientMonthlyTarget::create(['client_id' => $client->id, 'month' => $special, 'reels' => 7, 'posts' => 0, 'stories' => 0]);
        $target = $this->plan($client, $special, 7);

        $this->actingAs($this->admin())->put('/clients/'.$client->id, ['monthly_reels' => 4])->assertSessionHasNoErrors();

        $this->assertSame(4, $follows->fresh()->source_count);
        $this->assertSame(10, $manual->fresh()->source_count);
        $this->assertSame(12, $manual->fresh()->override_count);
        $this->assertSame(10, $past->fresh()->source_count);
        $this->assertSame(7, $target->fresh()->source_count);
    }

    public function test_a_month_specific_target_updates_only_that_months_plan(): void
    {
        $client = $this->client(10);
        $month = now()->format('Y-m');
        $plan = $this->plan($client, $month, 10);
        $next = $this->plan($client, now()->addMonth()->format('Y-m'), 10);

        $this->actingAs($this->admin())->put('/clients/'.$client->id.'/monthly-targets', ['month' => $month, 'reels' => 3, 'posts' => 0, 'stories' => 0])->assertSessionHasNoErrors();

        $this->assertSame(3, $plan->fresh()->source_count);
        $this->assertSame(10, $next->fresh()->source_count);
    }
}
