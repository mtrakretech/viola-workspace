<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardPostingMetricsTest extends TestCase
{
    use RefreshDatabase;

    public function test_daily_posting_metrics_count_posting_dates_completion_and_day_rollover(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-26 23:59:00', 'Asia/Baghdad'));
        try {
            $user = User::factory()->create(['is_active' => true]);
            $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
            $client = Client::create(['name' => 'Daily metrics', 'is_active' => true]);
            $create = function (string $slug, string $date, string $status = 'pending', array $extra = []) use ($user, $client) {
                $type = WorkType::firstOrCreate(['slug' => $slug], ['name' => $slug, 'color' => '#123456', 'is_active' => true]);
                return Task::create($extra + ['user_id' => $user->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'scheduled_date' => $date, 'status' => $status, 'created_by' => $user->id]);
            };
            $create('post', '2026-11-26');
            $create('post', '2026-11-26', 'completed');
            $create('over-post', '2026-11-26', 'completed');
            $create('reel', '2026-11-26', 'completed');
            $create('over-reel', '2026-11-26');
            $create('post', '2026-11-27', 'pending', ['prepare_date' => '2026-11-26']);
            $create('reel', '2026-11-25', 'completed', ['production_date' => '2026-11-26']);
            $this->actingAs($user)->get('/dashboard')->assertInertia(fn (Assert $page) => $page
                ->where('dashboardDate', '2026-11-26')->where('stats.posts_today', 3)->where('stats.reels_today', 2)
                ->where('stats.posts_completed_today', 2)->where('stats.reels_completed_today', 1));
            Carbon::setTestNow(Carbon::parse('2026-11-27 00:01:00', 'Asia/Baghdad'));
            $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page
                ->where('dashboardDate', '2026-11-27')->where('stats.posts_today', 1)->where('stats.reels_today', 0)
                ->where('stats.posts_completed_today', 0)->where('stats.reels_completed_today', 0));
        } finally { Carbon::setTestNow(); }
    }
}
