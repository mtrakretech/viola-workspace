<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\ActivityLog;
use App\Models\Permission;
use App\Models\ProductionEntry;
use App\Models\ProductionPlan;
use App\Models\Role;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductionTeamTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow(Carbon::create(2026, 10, 12, 9, 30));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function team(): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::where('slug', 'production-team')->firstOrFail());
        $permission = \App\Models\Permission::firstOrCreate(['slug' => 'workspace-spaces'], ['name' => 'Access Spaces']);
        $user->roles()->first()->permissions()->syncWithoutDetaching([$permission->id]);
        return $user;
    }

    private function admin(): User
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        return $user;
    }

    private function client(): Client
    {
        return Client::create(['name' => 'Production client', 'monthly_reels' => 3, 'is_active' => true]);
    }

    private function entry(array $attributes = []): array
    {
        return array_merge(['month' => '2026-10', 'recording_name' => 'Recording A', 'recorded_at' => '2026-10-12', 'editing' => true, 'posted' => false, 'cancelled' => false, 'notes' => 'First cut', 'version' => 0], $attributes);
    }

    public function test_production_activity_returns_actor_identity_and_change_values(): void
    {
        $client = $this->client();
        $user = $this->team();
        $this->actingAs($user)->put('/production-team/'.$client->id.'/entries/1', $this->entry())->assertSessionHasNoErrors();
        $this->assertDatabaseHas('production_entry_changes', ['actor_id' => $user->id]);
        $this->get('/production-team/'.$client->id)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('rows.0.activity.0.actor_id', $user->id)
            ->where('rows.0.activity.0.actor', $user->name)
            ->where('rows.0.activity.0.changes.recording_name.after', 'Recording A')
            ->where('rows.0.activity.0.changes.editing.after', true));
    }

    public function test_recording_credit_survives_renames_and_a_missing_last_editor(): void
    {
        $client = $this->client();
        $recorder = $this->team();
        $this->actingAs($recorder)->put('/production-team/'.$client->id.'/entries/1',
            $this->entry(['editing' => false]))->assertSessionHasNoErrors();
        $editor = $this->admin();
        $this->actingAs($editor)->put('/production-team/'.$client->id.'/entries/1',
            $this->entry(['recording_name' => 'Renamed recording', 'editing' => false, 'version' => 1]))
            ->assertSessionHasNoErrors();
        $this->get('/production-team?month=2026-10')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('pendingEditing.0.editor_name', $editor->name)
            ->where('pendingEditing.0.recorded_by.name', $recorder->name));
        DB::table('production_entries')->where('updated_by', $editor->id)->update(['updated_by' => null]);

        $this->get('/production-team?month=2026-10')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('pendingEditing.0.editor_name', null)
            ->where('pendingEditing.0.recorded_by.name', $recorder->name)
            ->where('clients.0.recordings.0.recorded_by.name', $recorder->name));
        $this->get('/production-team/'.$client->id.'?month=2026-10')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('allXams.0.recorded_by.name', $recorder->name));
    }

    #[\PHPUnit\Framework\Attributes\Group('needs-review')]
    public function test_production_notification_is_explicit_scoped_and_links_to_the_saved_row(): void
    {
        $client = $this->client();
        $user = $this->team();
        $manager = User::factory()->create(['is_active' => true]);
        $manager->roles()->attach(Role::firstOrCreate(['slug' => 'manager'], ['name' => 'Manager']));
        $writer = User::factory()->create(['is_active' => true]);
        $writer->roles()->attach(Role::firstOrCreate(['slug' => 'content-writer'], ['name' => 'Content Writer']));
        $other = User::factory()->create(['is_active' => true]);
        $this->actingAs($user)->put('/production-team/'.$client->id.'/entries/1', $this->entry())->assertSessionHasNoErrors();
        $url = '/production-team/'.$client->id.'/entries/1/notify';
        $this->post($url, ['month' => '2026-10', 'version' => 2])->assertSessionHasErrors('version');
        $this->assertDatabaseCount('workspace_announcements', 0);
        $this->post($url, ['month' => '2026-10', 'version' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('workspace_announcements', ['title' => 'Production update', 'recipient_count' => 2, 'action_url' => '/clients-calendar/production-team/'.$client->id.'?month=2026-10&page=1#production-row-1']);
        $this->assertDatabaseHas('workspace_announcement_recipients', ['user_id' => $manager->id]);
        $this->assertDatabaseHas('workspace_announcement_recipients', ['user_id' => $writer->id]);
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['user_id' => $other->id]);
    }

    public function test_directory_only_includes_positive_reels_and_new_rows_have_blank_dates_without_get_writes(): void
    {
        $client = $this->client();
        Client::create(['name' => 'Inactive client', 'is_active' => false]);
        $this->actingAs($this->team())->get('/production-team')->assertOk()->assertInertia(fn (Assert $page) => $page->component('ProductionTeam/Index')->has('clients', 1));
        $this->get('/production-team/'.$client->id)->assertOk()->assertInertia(fn (Assert $page) => $page->component('ProductionTeam/Show')
            ->where('rowCount', 3)->has('rows', 3)->where('rows.0.recorded_at', '')->where('canFill', true));
        $this->assertDatabaseCount('production_plans', 0);
        $this->assertDatabaseCount('production_entries', 0);
    }

    public function test_blank_recording_dates_can_be_saved_selected_and_cleared(): void
    {
        $client = $this->client();
        $this->actingAs($this->team())->put('/production-team/'.$client->id.'/entries/1', $this->entry(['recorded_at' => '']))->assertSessionHasNoErrors();
        $this->assertNull(ProductionEntry::first()->recorded_at);
        $this->put('/production-team/'.$client->id.'/entries/1', $this->entry(['recorded_at' => '2026-10-15', 'version' => 1]))->assertSessionHasNoErrors();
        $this->assertSame('2026-10-15', ProductionEntry::first()->recorded_at->format('Y-m-d'));
        $this->put('/production-team/'.$client->id.'/entries/1', $this->entry(['recorded_at' => null, 'version' => 2]))->assertSessionHasNoErrors();
        $this->get('/production-team/'.$client->id)->assertInertia(fn (Assert $page) => $page->where('rows.0.recorded_at', ''));
        $this->assertNull(ProductionEntry::first()->recorded_at);
    }

    public function test_recording_date_requires_a_nonempty_xam_name(): void
    {
        $client = $this->client();
        $this->actingAs($this->team())->put('/production-team/'.$client->id.'/entries/1', $this->entry(['recording_name' => '  ', 'recorded_at' => '2026-10-15']))
            ->assertSessionHasErrors('recording_name');
        $this->assertDatabaseCount('production_entries', 0);
        $this->put('/production-team/'.$client->id.'/entries/1', $this->entry(['recording_name' => 'XAM', 'recorded_at' => '2026-10-15']))
            ->assertSessionHasNoErrors();
    }

    public function test_directory_counts_only_dated_active_rows_and_posted_completion(): void
    {
        $client = $this->client();
        $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-10', 'source_count' => 3, 'override_count' => 2]);
        $plan->entries()->create(['position' => 1, 'recording_name' => 'Undated', 'posted' => true]);
        $plan->entries()->create(['position' => 2, 'recorded_at' => '2026-10-12', 'posted' => false]);
        $plan->entries()->create(['position' => 3, 'recorded_at' => '2026-10-12', 'posted' => true]);
        $this->actingAs($this->admin())->get('/production-team?month=2026-10')->assertInertia(fn (Assert $page) => $page
            ->where('clients.0.row_count', 2)->where('clients.0.saved_count', 1)->where('clients.0.posted_count', 0));
        $plan->entries()->where('position', 2)->update(['posted' => true]);
        $this->get('/production-team?month=2026-10')->assertInertia(fn (Assert $page) => $page->where('clients.0.posted_count', 1));
        $plan->entries()->where('position', 2)->update(['recorded_at' => null]);
        $this->get('/production-team?month=2026-10')->assertInertia(fn (Assert $page) => $page->where('clients.0.saved_count', 0));
    }

    public function test_canceled_recordings_are_removed_from_the_waiting_for_editing_list(): void
    {
        $client = $this->client();
        $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-10', 'source_count' => 3]);
        $plan->entries()->create(['position' => 1, 'recording_name' => 'Needs edit', 'recorded_at' => '2026-10-12']);
        $plan->entries()->create(['position' => 2, 'recording_name' => 'Canceled', 'recorded_at' => '2026-10-12', 'cancelled' => true]);
        $plan->entries()->create(['position' => 3, 'recording_name' => 'Already edited', 'recorded_at' => '2026-10-12', 'editing' => true]);

        $this->actingAs($this->admin())->get('/production-team?month=2026-10')->assertInertia(fn (Assert $page) => $page
            ->has('clients.0.needs_editing', 1)
            ->where('clients.0.needs_editing.0.recording_name', 'Needs edit'));
    }

    public function test_editing_reminders_include_all_months_and_clients_outside_the_selected_range(): void
    {
        $client = Client::create(['name' => 'Previous client', 'monthly_reels' => 0, 'is_active' => true]);
        $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2025-12', 'source_count' => 3, 'override_count' => 2]);
        $plan->entries()->create(['position' => 1, 'recording_name' => 'Old XAM', 'recorded_at' => '2025-12-20', 'notes' => str_repeat('Long note ', 100)."\nSecond line"]);
        $plan->entries()->create(['position' => 2, 'recording_name' => 'Undated XAM']);
        $plan->entries()->create(['position' => 3, 'recording_name' => 'Archived XAM', 'recorded_at' => '2025-12-20']);
        $this->actingAs($this->admin())->get('/production-team?month=2026-10')->assertInertia(fn (Assert $page) => $page
            ->has('clients', 0)->has('pendingEditing', 2)
            ->where('pendingEditing.0.recording_name', 'Old XAM')
            ->where('pendingEditing.0.notes', str_repeat('Long note ', 100)."\nSecond line")
            ->where('pendingEditing.1.notes', null)
            ->where('pendingEditing.1.recording_name', 'Undated XAM'));
        $plan->entries()->where('position', 1)->update(['editing' => true]);
        $this->get('/production-team?month=2026-11')->assertInertia(fn (Assert $page) => $page
            ->has('pendingEditing', 1)->where('pendingEditing.0.recording_name', 'Undated XAM')
            ->has('pendingPosting', 1)->where('pendingPosting.0.recording_name', 'Old XAM'));
        $plan->entries()->where('position', 1)->update(['posted' => true]);
        $this->get('/production-team?month=2026-11')->assertInertia(fn (Assert $page) => $page
            ->has('pendingPosting', 0)->has('pendingEditing', 1));
        $client->update(['is_active' => false]);
        $this->get('/production-team?month=2026-11')->assertInertia(fn (Assert $page) => $page
            ->has('pendingPosting', 0)->has('pendingEditing', 0));
    }

    public function test_directory_defaults_to_current_month_and_finds_old_plan_xam_by_actual_recording_date(): void
    {
        $client = $this->client();
        $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-08', 'source_count' => 3]);
        $plan->entries()->create([
            'position' => 1, 'recording_name' => 'August shoot edited later', 'recorded_at' => '2026-10-28',
            'editing' => false, 'xam_changed_at' => '2026-08-10 14:00:00',
        ]);

        $this->actingAs($this->admin())->get('/production-team')->assertInertia(fn (Assert $page) => $page
            ->where('startDate', '2026-10-01')->where('endDate', '2026-10-31')
            ->where('clients.0.reel_target', 3)->where('clients.0.row_count', 3)
            ->where('clients.0.recordings.0.recording_name', 'August shoot edited later')
            ->where('clients.0.needs_editing.0.month', '2026-08')
            ->where('clients.0.needs_editing.0.date', '2026-10-28'));

        $this->get('/production-team?start_date=2026-10-01&end_date=2026-10-31')->assertInertia(fn (Assert $page) => $page
            ->where('clients.0.recordings.0.month', '2026-08'));

        $this->get('/production-team?start_date=2026-11-01&end_date=2026-11-30')->assertInertia(fn (Assert $page) => $page->has('clients', 1)->where('clients.0.recordings', []));
    }

    public function test_client_tracker_shows_all_named_xams_across_plan_months(): void
    {
        $client = $this->client();
        $august = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-08', 'source_count' => 3]);
        $august->entries()->create(['position' => 1, 'recording_name' => 'Shkoy summer shoot', 'recorded_at' => '2026-08-12']);
        $october = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-10', 'source_count' => 3]);
        $october->entries()->create(['position' => 2, 'recording_name' => 'Shkoy October shoot', 'recorded_at' => '2026-10-28']);

        $this->actingAs($this->admin())->get('/production-team/'.$client->id.'?month=2026-10')
            ->assertInertia(fn (Assert $page) => $page->has('allXams', 2)
                ->where('allXams.0.recording_name', 'Shkoy summer shoot')
                ->where('allXams.1.recording_name', 'Shkoy October shoot'));
    }

    public function test_xam_history_includes_tracker_page_for_active_and_archived_rows(): void
    {
        $client = $this->client();
        $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-08', 'source_count' => 21]);
        $plan->entries()->create(['position' => 21, 'recording_name' => 'Recorded in October', 'recorded_at' => '2026-10-28']);
        foreach (range(22, 41) as $position) {
            $plan->entries()->create([
                'position' => $position,
                'recording_name' => $position === 41 ? 'Archived recording' : '',
                'recorded_at' => $position === 41 ? '2026-10-29' : null,
            ]);
        }

        $this->actingAs($this->admin())->get('/production-team/'.$client->id.'?month=2026-10')
            ->assertInertia(fn (Assert $page) => $page->has('allXams', 2)
                ->where('allXams.0.recording_name', 'Recorded in October')
                ->where('allXams.0.month', '2026-08')
                ->where('allXams.0.page', 2)
                ->where('allXams.0.archived', false)
                ->where('allXams.1.recording_name', 'Archived recording')
                ->where('allXams.1.archived', true)
                ->where('allXams.1.page', 3));
    }

    public function test_directory_respects_monthly_targets_and_plan_overrides(): void
    {
        $zero = Client::create(['name' => 'Monthly positive', 'monthly_reels' => 0, 'is_active' => true]);
        \App\Models\ClientMonthlyTarget::create(['client_id' => $zero->id, 'month' => '2026-10', 'reels' => 2, 'posts' => 0, 'stories' => 0]);
        $hidden = Client::create(['name' => 'Override zero', 'monthly_reels' => 4, 'is_active' => true]);
        ProductionPlan::create(['client_id' => $hidden->id, 'month' => '2026-10', 'source_count' => 4, 'override_count' => 0]);
        $shown = Client::create(['name' => 'Override positive', 'monthly_reels' => 0, 'is_active' => true]);
        ProductionPlan::create(['client_id' => $shown->id, 'month' => '2026-10', 'source_count' => 0, 'override_count' => 1]);
        $this->actingAs($this->team())->get('/production-team?month=2026-10')->assertInertia(fn (Assert $page) => $page->has('clients', 2)
            ->where('clients.0.id', $zero->id)->where('clients.1.id', $shown->id));
        $this->put('/production-team/'.$zero->id.'/entries/2', $this->entry(['recorded_at' => null]))->assertSessionHasNoErrors();
        $this->assertDatabaseHas('production_plans', ['client_id' => $zero->id, 'source_count' => 2]);
        $this->get('/production-team?month=2026-11')->assertInertia(fn (Assert $page) => $page->has('clients', 1)->where('clients.0.id', $hidden->id));
    }

    public function test_directory_excludes_inactive_clients(): void
    {
        $inactive = Client::create(['name' => 'A Inactive', 'monthly_reels' => 2, 'is_active' => false]);
        $active = Client::create(['name' => 'Z Active', 'monthly_reels' => 1, 'is_active' => true]);

        $this->actingAs($this->team())->get('/production-team?month=2026-10')->assertInertia(fn (Assert $page) => $page
            ->has('clients', 1)
            ->where('clients.0.id', $active->id));
        $this->get('/production-team/'.$inactive->id)->assertNotFound();
    }

    #[\PHPUnit\Framework\Attributes\Group('needs-review')]
    public function test_production_role_can_fill_forms_but_not_other_areas_or_monthly_counts(): void
    {
        $client = $this->client();
        $this->actingAs($this->team())->put('/production-team/'.$client->id.'/entries/1', $this->entry())->assertSessionHasNoErrors();
        $this->assertDatabaseHas('production_entries', ['position' => 1, 'editing' => true, 'posted' => false, 'notes' => 'First cut']);
        $this->assertDatabaseCount('tasks', 0);
        $this->put('/production-team/'.$client->id.'/plan', ['month' => '2026-10', 'override_count' => 10])->assertForbidden();
        foreach (['/tasks', '/users', '/roles', '/settings', '/spaces'] as $url) {
            $this->get($url)->assertForbidden();
        }
        foreach (['/dashboard', '/calendar', '/clients', '/reports', '/profile'] as $url) {
            $this->get($url)->assertOk();
        }
        $this->post('/tasks/batch', [])->assertForbidden();
        $this->get('/')->assertRedirect('/production-team');
        $this->get('/login')->assertRedirect('/production-team');
    }

    public function test_production_login_ignores_incompatible_intended_url(): void
    {
        $user = $this->team();
        $this->withSession(['url.intended' => '/calendar'])->post('/login', ['email' => $user->email, 'password' => 'password'])->assertRedirect('/production-team');
    }

    public function test_view_and_fill_permissions_are_enforced_independently(): void
    {
        $client = $this->client();
        $user = User::factory()->create();
        $this->actingAs($user)->get('/production-team')->assertForbidden();
        $user->permissions()->attach(Permission::where('slug', 'view-production-team')->firstOrFail());
        $this->get('/production-team/'.$client->id)->assertOk()->assertInertia(fn (Assert $page) => $page->where('canFill', false));
        $this->put('/production-team/'.$client->id.'/entries/1', $this->entry())->assertForbidden();
    }

    public function test_monthly_override_archives_saved_rows_and_restores_them_without_deletion(): void
    {
        $client = $this->client();
        $this->actingAs($this->team())->put('/production-team/'.$client->id.'/entries/3', $this->entry(['posted' => true]))->assertSessionHasNoErrors();
        $this->actingAs($this->admin())->put('/production-team/'.$client->id.'/plan', ['month' => '2026-10', 'override_count' => 1])->assertSessionHasNoErrors();
        $this->get('/production-team/'.$client->id.'?month=2026-10')->assertInertia(fn (Assert $page) => $page->where('rowCount', 1)->has('rows', 2)->where('rows.1.position', 3)->where('rows.1.archived', true)->where('rows.1.notes', 'First cut'));
        $this->put('/production-team/'.$client->id.'/entries/3', $this->entry(['version' => 1]))->assertForbidden();
        $this->put('/production-team/'.$client->id.'/plan', ['month' => '2026-10', 'override_count' => 3])->assertSessionHasNoErrors();
        $this->get('/production-team/'.$client->id.'?month=2026-10')->assertInertia(fn (Assert $page) => $page->where('rows.2.archived', false)->where('rows.2.posted', true));
        $this->assertDatabaseCount('production_entries', 1);
    }

    public function test_months_are_separate_and_source_snapshot_does_not_change_with_future_targets(): void
    {
        $client = $this->client();
        $this->actingAs($this->team())->put('/production-team/'.$client->id.'/entries/1', $this->entry())->assertSessionHasNoErrors();
        $client->update(['monthly_reels' => 5]);
        $this->get('/production-team/'.$client->id.'?month=2026-10')->assertInertia(fn (Assert $page) => $page->where('rowCount', 3));
        $this->get('/production-team/'.$client->id.'?month=2026-11')->assertInertia(fn (Assert $page) => $page->where('rowCount', 5)->where('rows.0.notes', ''));
        $this->actingAs($this->admin())->put('/production-team/'.$client->id.'/plan', ['month' => '2026-10', 'override_count' => null])->assertSessionHasNoErrors();
        $this->get('/production-team/'.$client->id.'?month=2026-10')->assertInertia(fn (Assert $page) => $page->where('rowCount', 5)->where('rows.0.notes', 'First cut'));
    }

    public function test_stale_saves_cannot_overwrite_a_team_members_changes(): void
    {
        $client = $this->client();
        $this->actingAs($this->team())->put('/production-team/'.$client->id.'/entries/1', $this->entry())->assertSessionHasNoErrors();
        $this->put('/production-team/'.$client->id.'/entries/1', $this->entry(['notes' => 'Stale write']))->assertSessionHasErrors('version');
        $this->assertSame('First cut', ProductionEntry::first()->notes);
        $this->put('/production-team/'.$client->id.'/entries/1', $this->entry(['notes' => 'Updated', 'version' => 1]))->assertSessionHasNoErrors();
        $this->assertSame(2, ProductionEntry::first()->version);
        $event = ActivityLog::where('action', 'production.entry.updated')->latest('id')->firstOrFail();
        $this->assertSame($client->name, $event->metadata['client_name']);
        $this->assertSame('2026-10-12', $event->metadata['changes']['recorded_at']['after']);
    }

    public function test_validation_and_row_boundaries_cannot_be_bypassed(): void
    {
        $client = $this->client();
        $this->actingAs($this->team())->put('/production-team/'.$client->id.'/entries/4', $this->entry())->assertForbidden();
        $this->assertDatabaseCount('production_plans', 0);
        $this->put('/production-team/'.$client->id.'/entries/1', $this->entry(['recorded_at' => 'invalid', 'notes' => str_repeat('x', 2001)]))->assertSessionHasErrors(['recorded_at', 'notes']);
        $this->get('/production-team?month=2026-99')->assertSessionHasErrors('month');
        $this->actingAs($this->admin())->put('/production-team/'.$client->id.'/plan', ['month' => '2026-10', 'override_count' => -1])->assertSessionHasErrors('override_count');
        $this->assertDatabaseCount('production_entries', 0);
    }

    public function test_client_accounts_cannot_access_production_even_with_direct_permission(): void
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::where('slug', 'client')->firstOrFail());
        $user->permissions()->attach(Permission::where('slug', 'view-production-team')->firstOrFail());
        $this->actingAs($user)->get('/production-team')->assertForbidden();
    }

    public function test_production_role_can_be_combined_with_staff_roles(): void
    {
        $team = $this->team();
        $admin = $this->admin();
        $staff = Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff']);
        $this->actingAs($admin)->put('/users/'.$team->id, ['roles' => [Role::where('slug', 'production-team')->value('id'), $staff->id]])->assertSessionHasNoErrors();
        $this->assertCount(2, $team->fresh()->roles);
        $this->assertFalse($team->fresh()->isProductionOnly());
    }

    public function test_large_plans_are_paginated(): void
    {
        $client = $this->client();
        $client->update(['monthly_reels' => 41]);
        $this->actingAs($this->team())->get('/production-team/'.$client->id.'?page=2')->assertInertia(fn (Assert $page) => $page->has('rows', 20)->where('rows.0.position', 21)->where('pageCount', 3));
    }

    public function test_production_role_is_protected_from_deletion(): void
    {
        $role = Role::where('slug', 'production-team')->firstOrFail();
        $this->actingAs($this->admin())->delete('/roles/'.$role->id)->assertSessionHasErrors('error');
        $this->assertDatabaseHas('roles', ['id' => $role->id, 'slug' => 'production-team']);
    }

    public function test_archived_rows_are_paginated_without_empty_gaps(): void
    {
        $client = $this->client();
        $client->update(['monthly_reels' => 41]);
        $this->actingAs($this->team())->put('/production-team/'.$client->id.'/entries/41', $this->entry())->assertSessionHasNoErrors();
        $this->actingAs($this->admin())->put('/production-team/'.$client->id.'/plan', ['month' => '2026-10', 'override_count' => 0])->assertSessionHasNoErrors();
        $this->get('/production-team/'.$client->id)->assertInertia(fn (Assert $page) => $page->where('pageCount', 1)->has('rows', 1)->where('rows.0.position', 41)->where('rows.0.archived', true));
    }
    public function test_extra_videos_add_rows_without_changing_the_package_and_show_in_reports(): void
    {
        $client = $this->client();
        $month = '2026-10';
        $this->actingAs($this->team())->post('/production-team/'.$client->id.'/extra?month='.$month)->assertRedirect();
        $this->post('/production-team/'.$client->id.'/extra?month='.$month)->assertRedirect();
        $plan = \App\Models\ProductionPlan::where(['client_id' => $client->id, 'month' => $month])->firstOrFail();
        $this->assertSame(2, (int) $plan->extra_count);
        $this->assertSame($plan->packageCount() + 2, $plan->rowCount());
        $this->assertSame($client->fresh()->monthly_reels, $plan->packageCount());
        $this->get('/production-team/'.$client->id.'?month='.$month)->assertInertia(fn ($page) => $page
            ->where('extraCount', 2)->where('rowCount', $plan->rowCount())
            ->where('rows.'.($plan->rowCount() - 1).'.extra', true)->where('rows.0.extra', false));
    }
}
