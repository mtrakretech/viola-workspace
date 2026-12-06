<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ActivityLogTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        return $user;
    }

    public function test_successful_login_is_logged_without_recording_secret_values(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.20', 'HTTP_USER_AGENT' => 'Example Chrome Windows'])
            ->post('/login', ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect();

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $user->id, 'action' => 'auth.login', 'category' => 'authentication',
            'ip_address' => '203.0.113.20', 'user_agent' => 'Example Chrome Windows',
        ]);
        $log = ActivityLog::firstOrFail();
        $this->assertNotContains('password', $log->metadata['fields']);
        $this->assertStringNotContainsString('password', json_encode($log->getAttributes()));
    }

    public function test_failed_login_is_logged_without_saving_the_submitted_email_or_password(): void
    {
        $this->post('/login', ['email' => 'not-a-user@example.test', 'password' => 'do-not-store-this'])
            ->assertSessionHasErrors('email');

        $log = ActivityLog::where('action', 'auth.login_failed')->firstOrFail();
        $this->assertNull($log->user_id);
        $this->assertNotContains('password', $log->metadata['fields'] ?? []);
        $this->assertStringNotContainsString('not-a-user@example.test', json_encode($log->getAttributes()));
        $this->assertStringNotContainsString('do-not-store-this', json_encode($log->getAttributes()));
    }

    public function test_activity_log_feed_is_super_admin_only_and_supports_filters(): void
    {
        $admin = $this->admin();
        ActivityLog::create([
            'user_id' => $admin->id, 'user_name' => $admin->name, 'action' => 'auth.login',
            'category' => 'authentication', 'description' => 'User signed in', 'ip_address' => '203.0.113.21',
            'metadata' => [], 'created_at' => now(),
        ]);
        $response = $this->actingAs($admin)->getJson('/activity-logs/feed?category=authentication&search=203.0.113.21');
        $response->assertOk()->assertJsonCount(1, 'logs.items')->assertJsonPath('logs.items.0.ip_address', '203.0.113.21');

        ActivityLog::insert(collect(range(1, 101))->map(fn () => [
            'user_id' => $admin->id, 'user_name' => $admin->name, 'action' => 'test.action',
            'category' => 'other', 'description' => 'Test event', 'metadata' => '{}', 'created_at' => now(),
        ])->all());
        $firstPage = $this->getJson('/activity-logs/feed?category=other')->assertOk()->assertJsonCount(100, 'logs.items')->assertJsonPath('logs.hasMore', true);
        $oldest = min(array_column($firstPage->json('logs.items'), 'id'));
        $this->getJson('/activity-logs/feed?category=other&before_id='.$oldest)
            ->assertOk()->assertJsonCount(1, 'logs.items')->assertJsonPath('logs.hasMore', false);

        $this->actingAs(User::factory()->create(['is_active' => true]))->getJson('/activity-logs/feed')->assertOk()->assertJsonCount(0, 'logs.items');
    }

    public function test_activity_log_defaults_to_two_months_and_filters_to_exact_times(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-01 14:35:00', 'Asia/Baghdad'));
        try {
            $admin = $this->admin();
            foreach ([
                ['Yesterday', '2026-10-31 23:59:00'],
                ['Morning', '2026-11-01 11:35:00'],
                ['Afternoon', '2026-11-01 13:05:00'],
            ] as [$description, $createdAt]) {
                ActivityLog::create([
                    'user_id' => $admin->id, 'user_name' => $admin->name,
                    'action' => 'test.time', 'category' => 'other', 'description' => $description,
                    'metadata' => [], 'created_at' => Carbon::parse($createdAt, 'Asia/Baghdad'),
                ]);
            }

            $this->actingAs($admin)->get('/activity-logs')->assertInertia(fn ($page) => $page
                ->where('filters.from', '2026-09-01T14:35')
                ->where('filters.to', '2026-11-01T23:59')
                ->has('logs.items', 3));

            $this->getJson('/activity-logs/feed?from=2026-11-01T11%3A00&to=2026-11-01T11%3A59&category=other')
                ->assertOk()->assertJsonCount(1, 'logs.items')->assertJsonPath('logs.items.0.description', 'Morning');
        } finally {
            Carbon::setTestNow();
        }
    }
}
