<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\Space;
use App\Models\SpaceNode;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PerformanceReadPathsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $version = app(\App\Http\Middleware\HandleInertiaRequests::class)->version(request());
        $this->withHeader('X-Inertia-Version', $version ?? '');
    }

    public function test_dashboard_reminder_polls_skip_task_serialization(): void
    {
        $this->assertReminderPollSkipsTasks('/dashboard', 'Dashboard');
    }

    public function test_calendar_reminder_polls_skip_task_and_space_serialization(): void
    {
        $this->assertReminderPollSkipsTasks('/calendar', 'Calendar/Index');
    }

    private function assertReminderPollSkipsTasks(string $url, string $component): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $client = Client::create(['name' => 'Performance', 'is_active' => true]);
        $type = WorkType::create(['name' => 'Post', 'slug' => 'post', 'is_active' => true, 'color' => '#123456']);
        Task::create(['user_id' => $user->id, 'client_id' => $client->id, 'work_type_id' => $type->id,
            'scheduled_date' => today(), 'created_by' => $user->id]);

        DB::enableQueryLog();
        DB::flushQueryLog();
        $response = $this->actingAs($user)->get($url, [
            'X-Inertia' => 'true', 'X-Inertia-Partial-Component' => $component,
            'X-Inertia-Partial-Data' => 'calendarReminders,reminderTaskIds,taskReminderTimes',
        ]);
        $response->assertOk()->assertJsonPath('component', $component);
        $queries = collect(DB::getQueryLog())->pluck('query');
        DB::disableQueryLog();
        $expensive = $queries->filter(fn ($query) => preg_match('/from ["`](tasks|space_nodes|space_connections|space_assets)["`]/i', $query));
        $this->assertCount(0, $expensive, $url.' executed unnecessary queries: '.$expensive->implode("\n"));
        $this->assertArrayNotHasKey('todayTasks', $response->json('props'));
        $this->assertArrayNotHasKey('dayTasksByDate', $response->json('props'));
    }

    public function test_space_assets_are_batched_and_isolated_by_space(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $space = Space::create(['name' => 'Visible']);
        $other = Space::create(['name' => 'Other']);
        foreach (range(1, 20) as $index) {
            $node = SpaceNode::create(['space_id' => $space->id, 'kind' => 'text', 'x' => $index, 'y' => 0]);
            DB::table('space_assets')->insert(['space_node_id' => $node->id, 'kind' => 'link', 'name' => 'Reference', 'value' => 'https://example.com/'.$index]);
        }
        $privateNode = SpaceNode::create(['space_id' => $other->id, 'kind' => 'text', 'x' => 0, 'y' => 0]);
        DB::table('space_assets')->insert(['space_node_id' => $privateNode->id, 'kind' => 'link', 'name' => 'Private', 'value' => 'https://example.com/private']);

        DB::enableQueryLog();
        DB::flushQueryLog();
        $response = $this->actingAs($user)->get('/spaces/'.$space->id, ['X-Inertia' => 'true']);
        $response->assertOk()->assertJsonCount(20, 'props.nodes');
        $queries = collect(DB::getQueryLog())->pluck('query');
        DB::disableQueryLog();
        $assetQueries = $queries->filter(fn ($query) => preg_match('/from ["`]space_assets["`]/i', $query));
        $this->assertCount(1, $assetQueries);
        $this->assertCount(20, collect($response->json('props.nodes'))->pluck('assets')->flatten(1));
        $response->assertDontSee('https://example.com/private', false);
    }
}
