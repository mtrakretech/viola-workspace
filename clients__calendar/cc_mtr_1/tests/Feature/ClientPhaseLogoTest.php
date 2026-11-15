<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ClientPhaseLogoTest extends TestCase
{
    use RefreshDatabase;

    public function test_phase_logo_migration_copies_legacy_logo_into_all_new_columns(): void
    {
        // Test the historical schema on its own database rather than dropping
        // tables referenced by the current schema inside a transaction.
        config(['database.connections.phase_fixture' => config('database.connections.sqlite')]);
        DB::setDefaultConnection('phase_fixture');
        try {
        (require database_path('migrations/0001_01_01_000000_create_users_table.php'))->up();
        (require database_path('migrations/2024_01_02_000003_create_work_types_table.php'))->up();

        $createClients = require database_path('migrations/2024_01_02_000002_create_clients_table.php');
        $createTasks = require database_path('migrations/2024_01_02_000004_create_tasks_table.php');
        $prepareFields = require database_path('migrations/2024_01_02_000007_add_prepare_fields_to_tasks.php');
        $productionFields = require database_path('migrations/2026_03_12_000001_add_production_fields_to_tasks.php');
        $phaseLogos = require database_path('migrations/2026_04_01_000004_add_phase_logos_to_clients_table.php');
        $cgiPhaseSupport = require database_path('migrations/2026_04_19_000001_add_cgi_phase_support_to_tasks_and_clients.php');

        $createClients->up();
        $createTasks->up();
        $prepareFields->up();
        $productionFields->up();

        DB::table('clients')->insert([
            'name' => 'Legacy Client',
            'logo_path' => 'clients/legacy.png',
            'description' => 'Migrated client',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $phaseLogos->up();
        $cgiPhaseSupport->up();

        $client = DB::table('clients')->first();

        $this->assertSame('clients/legacy.png', $client->prepare_logo_path);
        $this->assertSame('clients/legacy.png', $client->post_logo_path);
        $this->assertSame('clients/legacy.png', $client->production_logo_path);
        $this->assertSame('clients/legacy.png', $client->cgi_logo_path);
        } finally {
            DB::setDefaultConnection('sqlite');
            DB::purge('phase_fixture');
        }
    }

    public function test_main_logo_alone_supports_client_creation_and_all_calendar_phases(): void
    {
        Storage::fake('public');
        $user = $this->createSuperAdminUser(['create-clients', 'edit-clients']);
        $this->actingAs($user)->post('/clients', [
            'name' => 'One logo client',
            'main_logo' => $this->fakePng('main.png'),
            'is_active' => '1',
        ])->assertSessionHasNoErrors()->assertRedirect();
        $client = Client::firstOrFail();
        foreach (['prepare', 'post', 'production', 'cgi'] as $phase) {
            $this->assertSame($client->main_logo_url, $client->getLogoUrlForPhase($phase));
        }
        $this->actingAs($user)->put('/clients/'.$client->id, ['name' => 'Renamed client'])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->assertSame('Renamed client', $client->fresh()->name);
    }

    public function test_super_admin_can_create_client_with_four_phase_logos_and_portrait_print_settings(): void
    {
        Storage::fake('public');
        $user = $this->createSuperAdminUser(['create-clients']);

        $response = $this
            ->actingAs($user)
            ->post('/clients', [
                'name' => 'Phase Client',
                'description' => 'Three logos',
                'is_active' => '1',
                'main_logo' => $this->fakePng('main.png'),
                'prepare_logo' => $this->fakePng('prepare.png'),
                'post_logo' => $this->fakePng('post.png'),
                'production_logo' => $this->fakePng('production.png'),
                'cgi_logo' => $this->fakePng('cgi.png'),
                'print_primary_color' => '#123456',
                'print_accent_color' => '#FEDCBA',
                'print_reel_color' => '#FF3366',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $client = Client::firstOrFail();

        $this->assertNotNull($client->main_logo_path);
        $this->assertNotNull($client->prepare_logo_path);
        $this->assertNotNull($client->post_logo_path);
        $this->assertNotNull($client->production_logo_path);
        $this->assertNull($client->cgi_logo_path);
        $this->assertSame('#123456', $client->print_primary_color);
        $this->assertSame('#FEDCBA', $client->print_accent_color);
        $this->assertSame('#FF3366', $client->print_reel_color);
        Storage::disk('public')->assertExists($client->main_logo_path);
        Storage::disk('public')->assertExists($client->prepare_logo_path);
        Storage::disk('public')->assertExists($client->post_logo_path);
        Storage::disk('public')->assertExists($client->production_logo_path);
    }

    public function test_portrait_main_logo_is_optional_and_print_colors_default_on_create(): void
    {
        Storage::fake('public');
        $user = $this->createSuperAdminUser(['create-clients']);

        $response = $this
            ->actingAs($user)
            ->post('/clients', [
                'name' => 'Default Print Client',
                'description' => 'No main logo',
                'is_active' => '1',
                'prepare_logo' => $this->fakePng('prepare.png'),
                'post_logo' => $this->fakePng('post.png'),
                'production_logo' => $this->fakePng('production.png'),
                'cgi_logo' => $this->fakePng('cgi.png'),
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $client = Client::firstOrFail();

        $this->assertNull($client->main_logo_path);
        $this->assertSame('#0F3F35', $client->print_primary_color);
        $this->assertSame('#FFD22E', $client->print_accent_color);
        $this->assertSame('#FF3366', $client->print_reel_color);
    }

    public function test_super_admin_can_replace_single_phase_logo_without_losing_the_others(): void
    {
        Storage::fake('public');
        $user = $this->createSuperAdminUser(['edit-clients']);

        $client = Client::create([
            'name' => 'Editable Client',
            'main_logo_path' => $this->fakePng('old-main.png')->store('clients', 'public'),
            'prepare_logo_path' => $this->fakePng('old-prepare.png')->store('clients', 'public'),
            'post_logo_path' => $this->fakePng('old-post.png')->store('clients', 'public'),
            'production_logo_path' => $this->fakePng('old-production.png')->store('clients', 'public'),
            'cgi_logo_path' => $this->fakePng('old-cgi.png')->store('clients', 'public'),
            'is_active' => true,
        ]);

        $oldMain = $client->main_logo_path;
        $oldPrepare = $client->prepare_logo_path;
        $oldPost = $client->post_logo_path;
        $oldProduction = $client->production_logo_path;
        $oldCgi = $client->cgi_logo_path;

        $response = $this
            ->actingAs($user)
            ->put("/clients/{$client->id}", [
                'name' => 'Editable Client',
                'description' => 'Updated description',
                'is_active' => '1',
                'main_logo' => $this->fakePng('new-main.png'),
                'post_logo' => $this->fakePng('new-post.png'),
                'print_primary_color' => '#0A332B',
                'print_accent_color' => '#FFE14D',
                'print_reel_color' => '#FF2255',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $client->refresh();

        $this->assertNotSame($oldMain, $client->main_logo_path);
        $this->assertSame($oldPrepare, $client->prepare_logo_path);
        $this->assertSame($oldProduction, $client->production_logo_path);
        $this->assertSame($oldCgi, $client->cgi_logo_path);
        $this->assertNotSame($oldPost, $client->post_logo_path);
        $this->assertSame('#0A332B', $client->print_primary_color);
        $this->assertSame('#FFE14D', $client->print_accent_color);
        $this->assertSame('#FF2255', $client->print_reel_color);
        Storage::disk('public')->assertExists($client->main_logo_path);
        Storage::disk('public')->assertExists($client->prepare_logo_path);
        Storage::disk('public')->assertExists($client->production_logo_path);
        Storage::disk('public')->assertExists($client->cgi_logo_path);
        Storage::disk('public')->assertExists($client->post_logo_path);
        Storage::disk('public')->assertMissing($oldMain);
        Storage::disk('public')->assertMissing($oldPost);
    }

    public function test_deleting_client_removes_all_phase_logo_files(): void
    {
        Storage::fake('public');
        $user = $this->createSuperAdminUser(['delete-clients']);

        $client = Client::create([
            'name' => 'Delete Client',
            'main_logo_path' => $this->fakePng('main.png')->store('clients', 'public'),
            'prepare_logo_path' => $this->fakePng('prepare.png')->store('clients', 'public'),
            'post_logo_path' => $this->fakePng('post.png')->store('clients', 'public'),
            'production_logo_path' => $this->fakePng('production.png')->store('clients', 'public'),
            'cgi_logo_path' => $this->fakePng('cgi.png')->store('clients', 'public'),
            'is_active' => true,
        ]);

        $main = $client->main_logo_path;
        $prepare = $client->prepare_logo_path;
        $post = $client->post_logo_path;
        $production = $client->production_logo_path;
        $cgi = $client->cgi_logo_path;

        $response = $this
            ->actingAs($user)
            ->delete("/clients/{$client->id}");

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseMissing('clients', ['id' => $client->id]);
        Storage::disk('public')->assertMissing($main);
        Storage::disk('public')->assertMissing($prepare);
        Storage::disk('public')->assertMissing($post);
        Storage::disk('public')->assertMissing($production);
        Storage::disk('public')->assertMissing($cgi);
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
                'group' => 'Clients',
            ]);
        });

        $role->permissions()->sync($permissions->pluck('id'));
        $user->roles()->attach($role);

        return $user;
    }

    private function fakePng(string $name): UploadedFile
    {
        return UploadedFile::fake()->createWithContent(
            $name,
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lQF5NwAAAABJRU5ErkJggg==')
        );
    }
}
