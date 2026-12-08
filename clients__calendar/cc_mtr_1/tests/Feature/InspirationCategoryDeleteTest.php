<?php
namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class InspirationCategoryDeleteTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => $role]));
        return $user;
    }

    public function test_only_super_admins_can_remove_inspiration_categories(): void
    {
        Storage::fake('local');
        $board = ['items' => [['id' => 'a', 'title' => 'A', 'category' => 'Cafe', 'clientId' => 'custom-cafe']], 'categories' => [['id' => 'custom-cafe', 'name' => 'Cafe']]];
        $withoutCategory = ['items' => [], 'categories' => []];
        $staff = $this->user('viola-staff');
        $this->actingAs($staff)->postJson('/workspace/inspiration', $board)->assertOk();
        $this->postJson('/workspace/inspiration', $withoutCategory)->assertForbidden();
        $this->getJson('/workspace/inspiration')->assertJsonPath('board.categories.0.id', 'custom-cafe');
        // Removing only ideas stays allowed for staff.
        $this->postJson('/workspace/inspiration', ['items' => [], 'categories' => $board['categories']])->assertOk();

        $admin = $this->user('super-admin');
        $this->actingAs($admin)->postJson('/workspace/inspiration', $board)->assertOk();
        $this->postJson('/workspace/inspiration', $withoutCategory)->assertOk();
        $this->getJson('/workspace/inspiration')->assertJsonPath('board.categories', []);
    }
}
