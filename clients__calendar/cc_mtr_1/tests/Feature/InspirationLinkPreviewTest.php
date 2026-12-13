<?php
namespace Tests\Feature;
use Tests\TestCase;
use App\Models\User;
use App\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
class InspirationLinkPreviewTest extends TestCase
{
    use RefreshDatabase;
    public function test_preview_rejects_untrusted_destinations(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $role = Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']);
        $user->roles()->attach($role);
        foreach (['https://127.0.0.1/', 'https://instagram.com.evil.example/', 'https://user:pass@instagram.com/', 'https://instagram.com:8443/'] as $url) {
            $this->actingAs($user)->postJson('/workspace/inspiration/preview', ['url' => $url])->assertUnprocessable();
        }
    }
}
