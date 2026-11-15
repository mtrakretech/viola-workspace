<?php
namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AIInstructionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_workspace_users_have_private_instructions_and_admin_can_manage_other_users(): void
    {
        Storage::fake('local');
        $owner = User::factory()->create(['is_active' => true]);
        $other = User::factory()->create(['is_active' => true]);
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->getJson('/workspace/ai-instructions')->assertUnauthorized();
        $this->actingAs($owner)->postJson('/workspace/ai-instructions', ['behavior' => 'Concise', 'custom' => 'Use Kurdish'])->assertOk();
        $this->actingAs($other)->getJson('/workspace/ai-instructions?userId='.$owner->id)->assertForbidden();
        $this->actingAs($other)->postJson('/workspace/ai-instructions', ['userId' => $owner->id, 'behavior' => 'overwrite', 'custom' => ''])->assertForbidden();
        $this->actingAs($admin)->getJson('/workspace/ai-instructions?userId='.$owner->id)->assertOk()->assertJsonPath('instructions.behavior', 'Concise');
        $this->actingAs($admin)->postJson('/workspace/ai-instructions', ['userId' => $other->id, 'behavior' => 'Detailed', 'custom' => ''])->assertOk();
        $this->actingAs($other)->getJson('/workspace/ai-instructions')->assertOk()->assertJsonPath('instructions.behavior', 'Detailed');
        $this->actingAs($owner)->postJson('/workspace/ai-instructions', ['behavior' => str_repeat('x', 6001), 'custom' => ''])->assertUnprocessable();
        $this->getJson('/workspace/ai-instructions')->assertJsonPath('instructions.behavior', 'Concise');
    }
}
