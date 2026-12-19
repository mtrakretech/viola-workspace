<?php
namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkspaceStorageTest extends TestCase
{
    use RefreshDatabase;

    #[\PHPUnit\Framework\Attributes\Group('needs-review')]
    public function test_storage_report_requires_active_super_admin(): void
    {
        $this->getJson('/workspace/storage')->assertUnauthorized();
        $user = User::factory()->create(['is_active' => true]);
        $this->actingAs($user)->getJson('/workspace/storage')->assertForbidden();
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->actingAs($user->fresh())->getJson('/workspace/storage')->assertOk()->assertJsonStructure(['measuredAt', 'rows' => [['label', 'bytes', 'guidance']]]);
    }
}
