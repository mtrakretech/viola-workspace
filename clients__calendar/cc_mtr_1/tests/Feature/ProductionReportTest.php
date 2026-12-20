<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\ProductionPlan;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductionReportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        // Exercise the retained report data service; the old page now redirects.
        \Illuminate\Support\Facades\Route::middleware(['web', 'auth'])->get('/_test/production-report', function (\Illuminate\Http\Request $request) {
            return \Inertia\Inertia::render('Reports/Index', app(\App\Http\Controllers\ProductionReportController::class)->data($request));
        });
    }

    private function admin(): User
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        return $user;
    }

    public function test_reel_cards_use_production_data_without_calendar_tasks(): void
    {
        $admin = $this->admin();
        $plan = $this->plan($admin);
        $this->actingAs($admin)->get('/reports?start_date=2026-11-01&end_date=2026-11-30&client_id='.$plan->client_id)
            ->assertInertia(fn (Assert $page) => $page
                ->where('reelSummary.scheduled', 10)
                ->where('reelSummary.completed', 1)
                ->where('reelSummary.edited', 1)
                ->where('reelSummary.pending', 9));
    }

    public function test_edited_reels_exclude_posted_cancelled_unedited_and_archived_rows(): void
    {
        $admin = $this->admin();
        $client = Client::create(['name' => 'Edited client', 'monthly_reels' => 6]);
        $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-11', 'source_count' => 6]);
        foreach ([
            1 => ['editing' => true, 'posted' => false],
            2 => ['editing' => true, 'posted' => true],
            3 => ['editing' => false, 'posted' => true],
            4 => ['editing' => false, 'posted' => false],
            5 => ['editing' => true, 'posted' => false, 'cancelled' => true],
            6 => ['editing' => true, 'posted' => false, 'recorded_at' => '2026-10-31 09:00:00'],
            7 => ['editing' => true, 'posted' => false],
        ] as $position => $row) {
            $plan->entries()->create($row + ['position' => $position, 'recorded_at' => '2026-11-02 09:00:00', 'recording_name' => 'Reel '.$position, 'updated_by' => $admin->id]);
        }
        $this->actingAs($admin)->get('/reports?start_date=2026-11-01&end_date=2026-11-30')
            ->assertInertia(fn (Assert $page) => $page->where('reelSummary.edited', 1)->where('reelSummary.completed', 2));
    }

    public function test_removed_tasks_page_redirects_to_calendar(): void
    {
        $this->actingAs($this->admin())->get('/tasks')->assertRedirect(route('calendar.index'));
    }

    private function plan(User $editor): ProductionPlan
    {
        $client = Client::create(['name' => 'Report client', 'monthly_reels' => 10]);
        $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-10', 'source_count' => 10, 'override_count' => 3]);
        foreach ([1, 2, 4] as $position) {
            $plan->entries()->create(['position' => $position, 'recorded_at' => '2026-11-02 09:00:00', 'recording_name' => '=1+1', 'notes' => '+unsafe formula', 'editing' => true, 'posted' => $position !== 2, 'updated_by' => $editor->id]);
        }
        return $plan;
    }

    public function test_dashboard_recordings_respect_dates_and_active_rows(): void
    {
        $admin = $this->admin();
        $plan = $this->plan($admin);
        $plan->entries()->create(['position' => 3, 'recorded_at' => '2026-11-02', 'recording_name' => '', 'editing' => false, 'posted' => false, 'updated_by' => $admin->id]);
        $this->travelTo(\Carbon\Carbon::parse('2026-11-23'));
        $this->actingAs($admin)->get('/reports')
            ->assertOk()->assertInertia(fn (Assert $page) => $page
                ->where('productionReport.totals.saved', 2)
                ->has('stats.recordings', 1)->where('stats.recordings.0.total', 2));
        $this->actingAs($admin)->get('/reports?start_date=2026-11-01&end_date=2026-11-30')
            ->assertOk()->assertInertia(fn (Assert $page) => $page->component('Reports/Index')
                ->where('productionReport.totals.saved', 2)->where('productionReport.totals.editing', 2)->where('productionReport.totals.posted', 1)
                ->has('stats.recordings', 1)->where('stats.recordings.0.total', 2)
                ->where('stats.recordings.0.edited', 2)->where('stats.recordings.0.posted', 1));
        $this->get('/reports?start_date=2026-10-01&end_date=2026-10-31')
            ->assertInertia(fn (Assert $page) => $page->has('stats.recordings', 0));
    }

    public function test_report_totals_use_plan_month_and_exclude_archived_completion(): void
    {
        $admin = $this->admin();
        $this->plan($admin);
        $this->actingAs($admin)->get('/_test/production-report?month=2026-10')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Reports/Index')
            ->where('totals.planned', 3)->where('totals.saved', 2)->where('totals.editing', 2)->where('totals.posted', 1)
            ->where('totals.unsaved', 1)->where('totals.pending', 0)->where('totals.archived', 1)->has('entries.data', 2)
            ->where('clients.0.name', 'Report client')->where('clients.0.logo_url', null)
            ->where('entries.data.0.editor_name', $admin->name)->where('entries.data.0.recorded_at', '2026-11-02 09:00:00'));
    }

    public function test_report_filters_summary_and_archive_filter_retains_history(): void
    {
        $admin = $this->admin();
        $this->plan($admin);
        $this->actingAs($admin)->get('/_test/production-report?month=2026-10&status=posted')->assertInertia(fn (Assert $page) => $page->where('totals.saved', 1)->has('entries.data', 1)->where('entries.data.0.position', 1));
        $this->get('/_test/production-report?month=2026-10&status=archived')->assertInertia(fn (Assert $page) => $page->has('entries.data', 1)->where('entries.data.0.position', 4)->where('entries.data.0.archived', 1));
        $this->get('/_test/production-report?month=2026-11')->assertInertia(fn (Assert $page) => $page->has('entries.data', 0)->where('totals.planned', 10));
    }

    public function test_report_includes_targets_without_saved_plans_and_handles_zero_targets(): void
    {
        $admin = $this->admin();
        Client::create(['name' => 'Not filled', 'monthly_reels' => 4]);
        Client::create(['name' => 'Zero target']);
        $this->actingAs($admin)->get('/_test/production-report?month=2026-10')->assertInertia(fn (Assert $page) => $page->where('totals.planned', 4)->where('totals.unsaved', 4)->where('totals.saved', 0)->has('summary', 2));
    }

    public function test_csv_is_filtered_and_neutralizes_spreadsheet_formulas(): void
    {
        $admin = $this->admin();
        $this->plan($admin);
        $response = $this->actingAs($admin)->get('/reports/production-team/export?month=2026-10&status=posted')->assertOk()->assertDownload('Production Team - 2026-10.csv');
        $csv = $response->streamedContent();
        $this->assertStringContainsString("'=1+1", $csv);
        $this->assertStringContainsString("'+unsafe formula", $csv);
        $this->assertStringContainsString('Report client', $csv);
        $this->assertSame(2, substr_count(trim($csv), "\n") + 1);
    }

    public function test_production_only_and_regular_employees_cannot_access_reports_or_export(): void
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::where('slug', 'production-team')->firstOrFail());
        $this->actingAs($user)->get('/reports/production-team')->assertForbidden();
        $this->get('/reports/production-team/export')->assertForbidden();
        $employee = User::factory()->create();
        $this->actingAs($employee)->get('/reports/production-team')->assertForbidden();
        $this->get('/reports/production-team/export')->assertForbidden();
    }

    public function test_report_validates_month_client_and_status(): void
    {
        $this->actingAs($this->admin())->get('/_test/production-report?month=not-a-month&client_id=999999&status=invalid')->assertSessionHasErrors(['month', 'client_id', 'status']);
    }

    public function test_report_pagination_uses_a_stable_tie_breaker(): void
    {
        $admin = $this->admin();
        $ids = [];
        for ($i = 0; $i < 21; $i++) {
            $client = Client::create(['name' => 'Same name', 'monthly_reels' => 1]);
            $plan = ProductionPlan::create(['client_id' => $client->id, 'month' => '2026-10', 'source_count' => 1]);
            $ids[] = $plan->entries()->create(['position' => 1])->id;
        }

        $this->actingAs($admin)->get('/_test/production-report?month=2026-10')
            ->assertInertia(fn (Assert $page) => $page->has('entries.data', 20)->where('entries.data.19.id', $ids[19]));
        $this->get('/_test/production-report?month=2026-10&page=2')
            ->assertInertia(fn (Assert $page) => $page->has('entries.data', 1)->where('entries.data.0.id', $ids[20]));
    }
    public function test_work_type_summaries_count_completed_and_pending_tasks(): void
    {
        $admin = $this->admin();
        $client = Client::create(['name' => 'Summary client', 'is_active' => true]);
        foreach (['post', 'reel'] as $slug) {
            $type = \App\Models\WorkType::firstOrCreate(['slug' => $slug], ['name' => $slug, 'color' => '#123456', 'is_active' => true]);
            foreach (['completed', 'pending'] as $status) {
                \App\Models\Task::create(['user_id' => $admin->id, 'created_by' => $admin->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'scheduled_date' => '2026-11-10', 'status' => $status]);
            }
        }
        $this->actingAs($admin)->get('/reports?start_date=2026-11-01&end_date=2026-11-30')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('designSummary.scheduled', 2)->where('designSummary.completed', 1)->where('designSummary.pending', 1)
            ->where('reelSummary.scheduled', 0)->where('reelSummary.completed', 0)->where('reelSummary.pending', 0));
    }
}
