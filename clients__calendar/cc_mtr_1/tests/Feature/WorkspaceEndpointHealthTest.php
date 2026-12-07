<?php
namespace Tests\Feature;
use App\Models\{Role, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class WorkspaceEndpointHealthTest extends TestCase
{
    use RefreshDatabase;
    public function test_reported_endpoints_work_with_an_authenticated_session(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->actingAs($user);
        foreach (['csrf', 'branding', 'appearance', 'notifications/inbox', 'notifications/push', 'section-updates'] as $path) {
            $this->getJson('/workspace/'.$path)->assertOk();
        }
        $this->getJson('/workspace/csrf')->assertHeader('Cache-Control', 'no-store, private');
        $this->get('/dashboard?workspace_embed=1')->assertOk();
        $this->postJson('/workspace/activity/heartbeat', ['active' => true, 'flush' => false, 'source' => (string) \Illuminate\Support\Str::uuid()])->assertOk();
    }
}
