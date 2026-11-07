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
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CalendarRedesignTest extends TestCase
{
    use RefreshDatabase;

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
            ->has('calendarOccurrencesByDate.2026-03-14', 1)
            ->has('dayTasksByDate.2026-03-10.prepare', 1)
            ->has('dayTasksByDate.2026-03-12.post', 1)
            ->has('dayTasksByDate.2026-03-14.cgi', 1)
        );

        $page = $response->viewData('page');
        $prepareOccurrences = data_get($page, 'props.calendarOccurrencesByDate.2026-03-10');
        $postOccurrences = data_get($page, 'props.calendarOccurrencesByDate.2026-03-12');
        $cgiOccurrences = data_get($page, 'props.calendarOccurrencesByDate.2026-03-14');

        $this->assertCount(1, $prepareOccurrences);
        $this->assertCount(1, $postOccurrences);
        $this->assertCount(1, $cgiOccurrences);
        $this->assertSame('prepare', $prepareOccurrences[0]['calendar_phase']);
        $this->assertSame('post', $postOccurrences[0]['calendar_phase']);
        $this->assertSame('cgi', $cgiOccurrences[0]['calendar_phase']);
        $this->assertSame('Acme', $prepareOccurrences[0]['client']['name']);
        $this->assertSame('/main-logo.png', $prepareOccurrences[0]['client_logo_url']);
        $this->assertSame('/main-logo.png', $postOccurrences[0]['client_logo_url']);
        $this->assertSame('/main-logo.png', $cgiOccurrences[0]['client_logo_url']);
        $this->assertCount(1, data_get($page, 'props.dayTasksByDate.2026-03-10.prepare'));
        $this->assertCount(1, data_get($page, 'props.dayTasksByDate.2026-03-12.post'));
        $this->assertCount(1, data_get($page, 'props.dayTasksByDate.2026-03-14.cgi'));
    }

    public function test_settings_schema_only_exposes_new_calendar_fields(): void
    {
        $user = $this->createSuperAdminUser(['view-settings']);

        $response = $this
            ->actingAs($user)
            ->get('/settings');

        $response->assertInertia(fn (Assert $page) => $page
            ->component('Settings/Index')
            ->has('calendarSettingsSchema.textFields', 7)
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
            'calendar_cgi_day_text',
        ], $textKeys->all());

        $this->assertContains('calendar_date_badge_bg_color', $colorKeys);
        $this->assertContains('calendar_day_sheet_bg_color', $colorKeys);
        $this->assertContains('day_color_production', $colorKeys);
        $this->assertContains('day_color_cgi', $colorKeys);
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
                'calendar_cgi_day_text' => 'CGI',
                'calendar_date_badge_bg_color' => '#123456',
                'calendar_date_badge_muted_text_color' => '#ABCDEF',
                'calendar_day_sheet_bg_color' => '#101820',
                'day_color_prepare' => '#FF0000',
                'day_color_post' => '#00FF00',
                'day_color_production' => '#0000FF',
                'day_color_cgi' => '#F97316',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings');

        $this->assertSame('Studio Calendar', Setting::get('calendar_page_title'));
        $this->assertSame('Prep', Setting::get('calendar_prepare_day_text'));
        $this->assertSame('CGI', Setting::get('calendar_cgi_day_text'));
        $this->assertSame('#123456', Setting::get('calendar_date_badge_bg_color'));
        $this->assertSame('#ABCDEF', Setting::get('calendar_date_badge_muted_text_color'));
        $this->assertSame('#101820', Setting::get('calendar_day_sheet_bg_color'));
        $this->assertSame('#FF0000', Setting::get('day_color_prepare'));
        $this->assertSame('#00FF00', Setting::get('day_color_post'));
        $this->assertSame('#0000FF', Setting::get('day_color_production'));
        $this->assertSame('#F97316', Setting::get('day_color_cgi'));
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
