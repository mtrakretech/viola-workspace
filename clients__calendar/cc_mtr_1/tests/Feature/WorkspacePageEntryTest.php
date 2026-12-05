<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use App\Support\WorkspacePageLink;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class WorkspacePageEntryTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        return $user;
    }

    public function test_standalone_pages_redirect_guests_and_members_into_the_workspace(): void
    {
        $client = Client::create(['name' => 'Workspace client', 'is_active' => true]);
        $pages = [
            '/clients' => ['assets', '/clients-calendar/clients'],
            '/clients/'.$client->id => ['assets', '/clients-calendar/clients/'.$client->id],
            '/production-team' => ['calendar', '/clients-calendar/production-team'],
            '/production-team/'.$client->id => ['calendar', '/clients-calendar/production-team/'.$client->id],
        ];
        foreach ($pages as $path => [$tab, $destination]) {
            $this->get($path, ['Sec-Fetch-Dest' => 'document'])
                ->assertRedirect(WorkspacePageLink::to($tab, $destination));
        }
        $this->actingAs($this->admin());
        foreach ($pages as $path => [$tab, $destination]) {
            $this->get($path, ['Sec-Fetch-Dest' => 'document'])
                ->assertRedirect(WorkspacePageLink::to($tab, $destination));
        }
    }

    public function test_missing_fetch_metadata_and_embed_query_do_not_expose_standalone_pages(): void
    {
        $this->actingAs($this->admin())->withoutHeader('Sec-Fetch-Dest');
        $this->get('/clients?embed=1')->assertRedirect(WorkspacePageLink::to('assets', '/clients-calendar/clients', ['embed' => '1']));
    }

    public function test_redirect_preserves_folder_section_and_production_filters(): void
    {
        $client = Client::create(['name' => 'Workspace client', 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->get('/clients/'.$client->id.'?section=Brand%20Assets', ['Sec-Fetch-Dest' => 'document'])
            ->assertRedirect(WorkspacePageLink::to('assets', '/clients-calendar/clients/'.$client->id, ['section' => 'Brand Assets']));
        $this->get('/production-team?start=2026-12-01&end=2026-12-31', ['Sec-Fetch-Dest' => 'document'])
            ->assertRedirect(WorkspacePageLink::to('calendar', '/clients-calendar/production-team', ['start' => '2026-12-01', 'end' => '2026-12-31']));
    }

    public function test_embedded_pages_and_inertia_navigation_keep_working(): void
    {
        $this->actingAs($this->admin());
        $this->get('/clients')->assertOk();
        $this->get('/production-team')->assertOk();
        $version = app(\App\Http\Middleware\HandleInertiaRequests::class)->version(request());
        $this->get('/clients', [
            'Sec-Fetch-Dest' => 'empty', 'X-Inertia' => 'true', 'X-Inertia-Version' => $version ?? '',
            'Referer' => 'http://localhost/clients-calendar/clients',
        ])->assertOk()->assertJsonPath('component', 'Clients/Index');
        $this->get('/clients', [
            'Sec-Fetch-Dest' => 'empty', 'X-Inertia' => 'true',
            'Referer' => 'https://example.com/clients-calendar/clients',
        ])->assertRedirect(WorkspacePageLink::to('assets', '/clients-calendar/clients'));
    }

    public function test_explicit_embed_marker_prevents_workspace_redirect(): void
    {
        $this->actingAs($this->admin());
        $this->get('/clients?workspace_embed=1', ['Sec-Fetch-Dest' => 'document'])->assertOk();
    }

    public function test_frame_context_does_not_grant_permission_to_other_clients_or_production(): void
    {
        $own = Client::create(['name' => 'Own', 'is_active' => true]);
        $other = Client::create(['name' => 'Other', 'is_active' => true]);
        $user = User::factory()->create(['is_active' => true, 'client_id' => $own->id]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client']));
        $this->actingAs($user)->get('/clients/'.$other->id)->assertForbidden();
        $this->get('/production-team')->assertForbidden();
    }

    public function test_search_links_open_the_workspace_and_correct_asset_section(): void
    {
        $client = Client::create(['name' => 'Whiten Studio', 'is_active' => true]);
        DB::table('workspace_client_assets')->insert([
            'client_id' => $client->id, 'category' => 'Notes', 'path' => '',
            'name' => 'WHITEN ON THE GO!', 'content' => 'A saved note',
            'created_at' => now(), 'updated_at' => now(),
        ]);
        $response = $this->actingAs($this->admin())->getJson('/workspace/search?q=whiten')->assertOk();
        $items = collect($response->json('items'))->keyBy('id');
        $this->assertSame(WorkspacePageLink::to('assets', '/clients-calendar/clients/'.$client->id), $items['client-'.$client->id]['url']);
        $asset = $items->first(fn ($item) => str_starts_with($item['id'], 'asset-'));
        $this->assertSame(WorkspacePageLink::to('assets', '/clients-calendar/clients/'.$client->id, ['section' => 'Notes']), $asset['url']);
    }

    public function test_client_folders_do_not_load_or_return_legacy_dashboard_data(): void
    {
        $client = Client::create(['name' => 'Folder only', 'is_active' => true]);
        $this->actingAs($this->admin());
        DB::enableQueryLog();
        DB::flushQueryLog();
        $response = $this->get('/clients/'.$client->id)->assertOk();
        $queries = collect(DB::getQueryLog())->pluck('query');
        DB::disableQueryLog();
        $props = $response->viewData('page')['props'];
        $this->assertArrayNotHasKey('tasks', $props);
        $this->assertArrayNotHasKey('stats', $props);
        $this->assertArrayHasKey('assets', $props);
        $this->assertCount(0, $queries->filter(fn ($query) => preg_match('/from ["`]tasks["`]/i', $query)));
    }
}
