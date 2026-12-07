<?php
namespace Tests\Feature;

use App\Models\{Client, Role, User};
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Storage};
use Tests\TestCase;

class ClientAssetAccessTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $role): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => $role]));
        return $user;
    }

    public function test_internal_users_can_open_and_download_inactive_client_assets(): void
    {
        Storage::fake('local');
        $client = Client::create(['name' => 'Archived business', 'is_active' => false]);
        Storage::disk('local')->put('archived-logo.svg', '<svg/>');
        $id = DB::table('workspace_client_assets')->insertGetId([
            'client_id' => $client->id, 'category' => 'Logos', 'name' => 'Archived logo', 'path' => 'archived-logo.svg',
        ]);
        foreach (['super-admin', 'viola-staff'] as $role) {
            $this->actingAs($this->account($role))->get('/clients/'.$client->id.'?section=Logos')->assertOk();
            $this->get('/clients/'.$client->id.'/assets/'.$id)->assertOk();
            $this->get('/clients')->assertInertia(fn ($page) => $page->has('folderAssets.'.$client->id, 1));
        }
        $this->actingAs($this->account('client'))->get('/clients/'.$client->id.'?section=Logos')->assertForbidden();
        $this->get('/clients/'.$client->id.'/assets/'.$id)->assertForbidden();
    }

    public function test_delete_requires_current_csrf_token(): void
    {
        $this->app->bind(ValidateCsrfToken::class, fn ($app) => new class($app, $app['encrypter']) extends ValidateCsrfToken {
            protected function runningUnitTests() { return false; }
        });
        Storage::fake('local');
        $client = Client::create(['name' => 'Test business', 'is_active' => true]);
        Storage::disk('local')->put('delete-me.pdf', 'test asset');
        $id = DB::table('workspace_client_assets')->insertGetId([
            'client_id' => $client->id, 'category' => 'Logos', 'name' => 'Delete me', 'path' => 'delete-me.pdf',
        ]);
        $url = '/clients/'.$client->id.'/assets/'.$id;
        $this->actingAs($this->account('super-admin'))->withSession(['_token' => 'current-token']);
        $this->delete($url, [], ['X-CSRF-TOKEN' => 'stale-token'])->assertStatus(419);
        $this->assertDatabaseHas('workspace_client_assets', ['id' => $id]);
        Storage::disk('local')->assertExists('delete-me.pdf');
        $token = $this->getJson('/workspace/csrf')->assertOk()->json('token');
        $this->delete($url, [], ['X-CSRF-TOKEN' => $token, 'X-XSRF-TOKEN' => 'stale-cookie-token'])->assertRedirect();
        $this->assertDatabaseMissing('workspace_client_assets', ['id' => $id]);
        Storage::disk('local')->assertMissing('delete-me.pdf');
    }
}
