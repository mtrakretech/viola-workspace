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

    public function test_only_super_admins_can_remove_shared_team_categories(): void
    {
        Storage::fake('local');
        $board = ['items' => [['id' => 'a', 'title' => 'A', 'category' => 'Cafe', 'clientId' => 'custom-cafe']], 'categories' => [['id' => 'custom-cafe', 'name' => 'Cafe']]];
        $empty = ['items' => [], 'categories' => []];
        $staff = $this->user('viola-staff');
        $team = '/workspace/inspiration?team=1';
        $this->actingAs($staff)->postJson($team, $board)->assertOk();
        $this->postJson($team, $empty + ['revision' => 1])->assertForbidden();
        $this->getJson($team)->assertJsonPath('board.categories.0.id', 'custom-cafe');
        // Removing only ideas stays allowed for staff.
        $this->postJson($team, ['items' => [], 'categories' => $board['categories'], 'revision' => 1])->assertOk();
        // Staff own their private boards, including categories.
        $this->postJson('/workspace/inspiration', $board)->assertOk();
        $this->postJson('/workspace/inspiration', $empty)->assertOk();

        $admin = $this->user('super-admin');
        $this->actingAs($admin)->postJson($team, ['items' => [], 'categories' => [], 'revision' => 2])->assertOk();
        $this->getJson($team)->assertJsonPath('board.categories', []);
    }

    public function test_boards_can_hold_more_than_a_hundred_ideas_and_explicit_grants_work_for_any_role(): void
    {
        Storage::fake('local');
        $items = collect(range(1, 150))->map(fn ($i) => ['id' => 'i'.$i, 'title' => 'Idea '.$i, 'category' => 'Cafe', 'clientId' => 'custom-cafe', 'images' => ['https://example.com/'.$i.'.jpg']])->all();
        $staff = $this->user('viola-staff');
        $this->actingAs($staff)->postJson('/workspace/inspiration?team=1', ['items' => $items, 'categories' => []])->assertOk();
        $this->getJson('/workspace/inspiration?team=1')->assertJsonCount(150, 'board.items');

        $client = $this->user('client');
        $this->actingAs($client)->getJson('/workspace/inspiration')->assertForbidden();
        $permission = \App\Models\Permission::firstOrCreate(['slug' => 'workspace-inspiration'], ['name' => 'Inspiration']);
        $client->roles()->first()->permissions()->attach($permission);
        $upload = $this->actingAs($client->fresh())->postJson('/workspace/inspiration/images', ['image' => \Illuminate\Http\UploadedFile::fake()->image('a.png', 1200, 800)])->assertCreated();
        // The gallery thumbnail is built at upload time, so the first view is already fast.
        $name = basename($upload->json('url'));
        Storage::disk('local')->assertExists('workspace-inspiration-images/'.$client->id.'/thumbnails/'.$name.'.jpg');
        $this->postJson('/workspace/inspiration?team=1', ['items' => [], 'categories' => []])->assertForbidden();
    }
}
