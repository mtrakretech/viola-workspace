<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Permission;
use App\Models\ProductionPlan;
use App\Models\Role;
use App\Models\Setting;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CalendarRedesignTest extends TestCase
{
    use RefreshDatabase;

    public function test_report_timeline_counts_each_phase_on_its_own_date(): void
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $client = Client::create(['name' => 'Timeline', 'is_active' => true]);
        $type = WorkType::create(['name' => 'Post', 'slug' => 'post', 'color' => '#123456', 'is_active' => true]);
        Task::create(['user_id' => $user->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'scheduled_date' => '2026-03-12', 'prepare_date' => '2026-03-11', 'created_by' => $user->id]);
        $response = $this->actingAs($user)->get('/reports?start_date=2026-03-11&end_date=2026-03-13');
        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->where('designSummary.scheduled', 1)
            ->where('designSummary.completed', 0)
            ->where('designSummary.pending', 1)
            ->where('stats.employees.0.design', 1)
            ->where('stats.employees.0.video', 0));

        $timeline = data_get($response->viewData('page'), 'props.stats.timeline');
        $this->assertSame([0, 1, 0], array_column($timeline, 'posts'));
        $this->assertSame([1, 0, 0], array_column($timeline, 'prepares'));
        $this->assertSame([0, 0, 0], array_column($timeline, 'productions'));
    }

    public function test_settings_cache_refreshes_after_logo_change(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('settings/first.png', 'image');
        Storage::disk('public')->put('settings/second.png', 'image');
        Setting::set('logo', 'settings/first.png');
        $this->assertSame('/storage/settings/first.png', Setting::getAllSettings()['logo']);
        Setting::set('logo', 'settings/second.png');
        $this->assertSame('/storage/settings/second.png', Setting::getAllSettings()['logo']);
    }

    public function test_public_upload_urls_use_the_current_origin(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('clients/logo.png', 'image');
        $client = Client::create(['name' => 'LAN client', 'is_active' => true, 'main_logo_path' => 'clients/logo.png']);
        $this->assertSame('/storage/clients/logo.png', $client->main_logo_url);
        $this->assertStringStartsWith('/', config('filesystems.disks.public.url'));
    }

    public function test_calendar_batches_connected_space_assets_and_keeps_them_isolated(): void
    {
        $user = User::factory()->create();
        $client = Client::create(['name' => 'Calendar client', 'is_active' => true]);
        $type = WorkType::create(['name' => 'Post', 'slug' => 'post', 'color' => '#123456', 'is_active' => true]);
        $space = DB::table('spaces')->insertGetId(['name' => 'Work', 'created_at' => now(), 'updated_at' => now()]);
        $otherSpace = DB::table('spaces')->insertGetId(['name' => 'Other', 'created_at' => now(), 'updated_at' => now()]);
        $task = Task::create(['user_id' => $user->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'scheduled_date' => '2026-03-12', 'status' => 'pending', 'created_by' => $user->id]);
        $node = \App\Models\SpaceNode::create(['space_id' => $space, 'task_id' => $task->id, 'kind' => 'text', 'content' => 'Task node']);
        $linked = \App\Models\SpaceNode::create(['space_id' => $space, 'kind' => 'text', 'content' => 'Linked node']);
        $referenceLink = \App\Models\SpaceNode::create(['space_id' => $space, 'task_id' => $task->id, 'kind' => 'reference', 'content' => 'https://example.com/space-link']);
        $other = \App\Models\SpaceNode::create(['space_id' => $otherSpace, 'kind' => 'text', 'content' => 'Other space']);
        DB::table('space_connections')->insert([['source_id' => $node->id, 'target_id' => $linked->id], ['source_id' => $node->id, 'target_id' => $other->id]]);
        DB::table('space_assets')->insert(['space_node_id' => $linked->id, 'kind' => 'link', 'name' => 'Reference', 'value' => 'https://example.com', 'created_at' => now(), 'updated_at' => now()]);
        $response = $this->actingAs($user)->get('/calendar?month=3&year=2026');
        $response->assertOk();
        $nodes = collect(data_get($response->viewData('page'), 'props.dayTasksByDate.2026-03-12.post.0.space_nodes'));
        $this->assertEqualsCanonicalizing([$node->id, $linked->id, $referenceLink->id], $nodes->pluck('id')->all());
        $this->assertSame('https://example.com/space-link', $nodes->firstWhere('id', $referenceLink->id)['url']);
        $this->assertSame('https://example.com', $nodes->firstWhere('id', $linked->id)['assets'][0]['url']);
        $this->assertSame($space, $nodes->firstWhere('id', $linked->id)['space_id']);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->actingAs($user->fresh());
        $this->put('/tasks/'.$task->id, [
            'user_id' => $user->id, 'client_id' => $client->id, 'work_type_id' => $type->id,
            'task_mode' => 'post', 'scheduled_date' => '2026-03-12',
            'space_notes' => [['id' => $linked->id, 'content' => 'Saved with task']],
        ])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertDatabaseHas('space_nodes', ['id' => $linked->id, 'content' => 'Saved with task']);
        $this->put('/tasks/'.$task->id, [
            'user_id' => $user->id, 'client_id' => $client->id, 'work_type_id' => $type->id,
            'task_mode' => 'post', 'scheduled_date' => '2026-03-12',
            'space_notes' => [['id' => $other->id, 'content' => 'Forbidden']],
        ])->assertForbidden();
        $this->assertSame('2026-03-12', data_get($response->viewData('page'), 'props.dayTasksByDate.2026-03-12.post.0.scheduled_date'));
        $user->roles()->attach(Role::where('slug', 'content-writer')->firstOrFail());
        $this->put('/spaces/'.$space.'/nodes/'.$linked->id, ['content' => 'Updated from calendar'])->assertRedirect();
        $this->assertDatabaseHas('space_nodes', ['id' => $linked->id, 'content' => 'Updated from calendar']);
        $this->get('/spaces/'.$space)->assertInertia(fn (Assert $page) => $page
            ->component('Spaces/Show')
            ->where('tasks.0.id', $task->id)
            ->where('tasks.0.scheduled_date', '2026-03-12'));
    }

    public function test_calendar_payload_excludes_xam_recordings(): void
    {
        $user = User::factory()->create();
        $client = Client::create(['name' => 'XAM Calendar Separation', 'is_active' => true]);
        $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-10', 'source_count' => 1]);
        $plan->entries()->create(['position' => 1, 'recording_name' => 'Private XAM record', 'recorded_at' => '2026-10-28']);

        $response = $this->actingAs($user)->get('/calendar?month=10&year=2026');
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Calendar/Index')
            ->where('calendarOccurrencesByDate', [])
            ->missing('allXams'));
        $this->assertStringNotContainsString('Private XAM record', $response->getContent());
    }

    public function test_calendar_payload_contains_explicit_phase_occurrences(): void
    {
        $user = User::factory()->create();
        $client = Client::create([
            'name' => 'Acme',
            'is_active' => true,
            'main_logo_path' => '/main-logo.png',
            'prepare_logo_path' => '/prepare-logo.png',
            'post_logo_path' => '/post-logo.png',
            'production_logo_path' => '/production-logo.png',
            'cgi_logo_path' => '/cgi-logo.png',
        ]);
        $workType = WorkType::create([
            'name' => 'Post',
            'slug' => 'post',
            'color' => '#F0B90B',
            'prepare_bg_color' => '#FF4D4F',
            'post_bg_color' => '#22C55E',
            'is_active' => true,
        ]);

        Task::create([
            'user_id' => $user->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'prepare_date' => '2026-03-10',
            'scheduled_date' => '2026-03-12',
            'production_date' => null,
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'status' => 'pending',
            'notes' => 'Design assets',
            'created_by' => $user->id,
        ]);

        Task::create([
            'user_id' => $user->id,
            'client_id' => $client->id,
            'work_type_id' => $workType->id,
            'prepare_date' => null,
            'scheduled_date' => null,
            'production_date' => null,
            'cgi_date' => '2026-03-14',
            'prepare_status' => 'pending',
            'production_status' => 'pending',
            'cgi_status' => 'pending',
            'status' => 'pending',
            'notes' => 'CGI render',
            'created_by' => $user->id,
        ]);

        $response = $this
            ->actingAs($user)
            ->get('/calendar?month=3&year=2026');

        $response->assertInertia(fn (Assert $page) => $page
            ->component('Calendar/Index')
            ->has('calendarOccurrencesByDate.2026-03-10', 1)
            ->has('calendarOccurrencesByDate.2026-03-12', 1)
            ->has('dayTasksByDate.2026-03-10.prepare', 1)
            ->has('dayTasksByDate.2026-03-12.post', 1)
        );

        $page = $response->viewData('page');
        $prepareOccurrences = data_get($page, 'props.calendarOccurrencesByDate.2026-03-10');
        $postOccurrences = data_get($page, 'props.calendarOccurrencesByDate.2026-03-12');

        $this->assertCount(1, $prepareOccurrences);
        $this->assertCount(1, $postOccurrences);
        $this->assertSame('prepare', $prepareOccurrences[0]['calendar_phase']);
        $this->assertSame('post', $postOccurrences[0]['calendar_phase']);
        $this->assertSame('Acme', $prepareOccurrences[0]['client']['name']);
        $this->assertSame('/main-logo.png', $prepareOccurrences[0]['client_logo_url']);
        $this->assertSame('/main-logo.png', $postOccurrences[0]['client_logo_url']);
        $this->assertCount(1, data_get($page, 'props.dayTasksByDate.2026-03-10.prepare'));
        $this->assertCount(1, data_get($page, 'props.dayTasksByDate.2026-03-12.post'));
    }

    public function test_settings_schema_only_exposes_new_calendar_fields(): void
    {
        $user = $this->createSuperAdminUser(['view-settings']);

        $response = $this
            ->actingAs($user)
            ->get('/settings');

        $response->assertInertia(fn (Assert $page) => $page
            ->component('Settings/Index')
            ->has('calendarSettingsSchema.textFields', 6)
            ->has('calendarSettingsSchema.colorGroups')
        );

        $page = $response->viewData('page');
        $textKeys = collect(data_get($page, 'props.calendarSettingsSchema.textFields'))->pluck('key');
        $colorKeys = collect(data_get($page, 'props.calendarSettingsSchema.colorGroups'))
            ->flatMap(fn (array $group) => collect($group['fields'])->pluck('key'))
            ->values();

        $this->assertEqualsCanonicalizing([
            'calendar_page_title',
            'calendar_add_task_text',
            'calendar_all_employees_text',
            'calendar_prepare_day_text',
            'calendar_post_day_text',
            'calendar_production_day_text',
        ], $textKeys->all());

        $this->assertContains('calendar_date_badge_bg_color', $colorKeys);
        $this->assertContains('calendar_day_sheet_bg_color', $colorKeys);
        $this->assertContains('day_color_production', $colorKeys);
        $this->assertNotContains('calendar_day_line_text', $textKeys);
        $this->assertNotContains('calendar_both_day_text', $textKeys);
        $this->assertNotContains('day_color_both', $colorKeys);
        $this->assertNotContains('calendar_logo_border_post', $colorKeys);
    }

    public function test_super_admin_can_update_new_calendar_settings(): void
    {
        $user = $this->createSuperAdminUser(['edit-settings']);

        $response = $this
            ->actingAs($user)
            ->from('/settings')
            ->put('/settings', [
                'calendar_page_title' => 'Studio Calendar',
                'calendar_prepare_day_text' => 'Prep',
                'calendar_post_day_text' => 'Posting',
                'calendar_production_day_text' => 'Production',
                'calendar_date_badge_bg_color' => '#123456',
                'calendar_date_badge_muted_text_color' => '#ABCDEF',
                'calendar_day_sheet_bg_color' => '#101820',
                'day_color_prepare' => '#FF0000',
                'day_color_post' => '#00FF00',
                'day_color_production' => '#0000FF',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings');

        $this->assertSame('Studio Calendar', Setting::get('calendar_page_title'));
        $this->assertSame('Prep', Setting::get('calendar_prepare_day_text'));
        $this->assertSame('#123456', Setting::get('calendar_date_badge_bg_color'));
        $this->assertSame('#ABCDEF', Setting::get('calendar_date_badge_muted_text_color'));
        $this->assertSame('#101820', Setting::get('calendar_day_sheet_bg_color'));
        $this->assertSame('#FF0000', Setting::get('day_color_prepare'));
        $this->assertSame('#00FF00', Setting::get('day_color_post'));
        $this->assertSame('#0000FF', Setting::get('day_color_production'));
    }

    private function createSuperAdminUser(array $permissionSlugs): User
    {
        $user = User::factory()->create();

        $role = Role::create([
            'name' => 'Super Admin',
            'slug' => 'super-admin',
            'description' => 'Full access',
        ]);

        $permissions = collect($permissionSlugs)->map(function (string $slug) {
            return Permission::create([
                'name' => ucwords(str_replace('-', ' ', $slug)),
                'slug' => $slug,
                'group' => 'Settings',
            ]);
        });

        $role->permissions()->sync($permissions->pluck('id'));
        $user->roles()->attach($role);

        return $user;
    }
}
