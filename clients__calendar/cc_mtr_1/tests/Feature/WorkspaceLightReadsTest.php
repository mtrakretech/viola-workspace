<?php

namespace Tests\Feature;

use App\Models\{Permission, Role, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class WorkspaceLightReadsTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        return $user;
    }

    public function test_public_shell_reads_need_no_database_once_settings_are_cached(): void
    {
        $paths = ['csrf', 'branding', 'appearance'];
        DB::table('settings')->insert(['key' => 'workspace_section_appearance', 'value' => '{}', 'type' => 'json']);
        $first = array_map(fn ($path) => $this->getJson('/workspace/'.$path)->assertOk()->json(), $paths);
        $queries = 0;
        DB::listen(function () use (&$queries) { $queries++; });
        foreach ($paths as $index => $path) {
            $again = $this->getJson('/workspace/'.$path)->assertOk()->json();
            if ($path !== 'csrf') $this->assertSame($first[$index], $again);
        }
        $this->assertSame(0, $queries);
        $this->assertNotEmpty($this->getJson('/workspace/csrf')->json('token'));
    }

    public function test_badges_count_unread_updates_from_others_only(): void
    {
        $user = $this->admin();
        $user->permissions()->attach(Permission::firstOrCreate(['slug' => 'view-production-team'], ['name' => 'Production']));
        $other = User::factory()->create();
        $add = fn (string $section, ?int $actor) => DB::table('workspace_section_updates')->insertGetId(['section' => $section, 'actor_id' => $actor, 'created_at' => now()]);
        $read = $add('production', $other->id);
        $add('production', $user->id);
        $add('production', $other->id);
        $latest = $add('production', null);
        $idea = $add('Inspiration', $other->id);
        DB::table('workspace_section_reads')->insert(['user_id' => $user->id, 'section' => 'production', 'last_id' => $read]);

        $response = $this->actingAs($user)->getJson('/workspace/section-updates')->assertOk();
        $response->assertJsonPath('counts.production', 2)->assertJsonPath('through.production', $latest)
            ->assertJsonPath('counts.Inspiration', 1)->assertJsonPath('through.Inspiration', $idea);
        $this->assertSame(0, $response->json('counts')['shortcut:feedback']);
        $this->assertSame(0, $response->json('through')['shortcut:feedback']);
        $this->postJson('/workspace/section-updates', ['section' => 'production', 'through' => $latest])->assertOk()->assertJsonPath('counts.production', 0);
    }
}
