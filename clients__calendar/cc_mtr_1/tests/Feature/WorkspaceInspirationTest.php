<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;
use Illuminate\Http\UploadedFile;

class WorkspaceInspirationTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_share_a_versioned_board_without_exposing_private_boards(): void
    {
        Storage::fake('local');
        $staff = Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff']);
        $owner = User::factory()->create(['is_active' => true]);
        $teammate = User::factory()->create(['is_active' => true]);
        $outsider = User::factory()->create(['is_active' => true]);
        $owner->roles()->attach($staff);
        $teammate->roles()->attach($staff);
        $private = ['items' => [['id' => 'private', 'title' => 'Private', 'category' => 'Ideas']], 'categories' => []];
        $shared = ['items' => [['id' => 'shared', 'title' => 'Shared', 'category' => 'Ideas']], 'categories' => []];
        $this->actingAs($owner)->postJson('/workspace/inspiration', $private)->assertOk();
        $this->postJson('/workspace/inspiration?team=1', $shared)->assertOk()->assertJsonPath('board.revision', 1);
        Storage::fake('public')->put('avatars/current.jpg', 'fixture');
        $owner->forceFill(['avatar' => 'avatars/current.jpg'])->save();
        $this->actingAs($teammate)->getJson('/workspace/inspiration?team=1')->assertJsonPath('board.items.0.author.avatar', $owner->avatar_url);
        Storage::disk('public')->delete('avatars/current.jpg');
        $this->getJson('/workspace/inspiration?team=1')->assertJsonPath('board.items.0.author.avatar', null);
        $this->actingAs($teammate)->getJson('/workspace/inspiration?team=1')->assertOk()->assertJsonPath('board.items.0.id', 'shared');
        $this->getJson('/workspace/inspiration')->assertOk()->assertJsonPath('board', null);
        $this->postJson('/workspace/inspiration?team=1', $shared)->assertConflict();
        $this->actingAs($outsider)->getJson('/workspace/inspiration?team=1')->assertForbidden();
        $this->actingAs($owner)->getJson('/workspace/inspiration')->assertOk()->assertJsonPath('board.items.0.id', 'private');
        Storage::disk('local')->put('workspace-inspiration-images/viola-staff-team/sample.png', 'fixture');
        $image = '/workspace/inspiration/images/team-sample.png';
        $this->actingAs($teammate)->get($image)->assertOk();
        $this->get('/workspace/inspiration/images/sample.png?team=1')->assertOk();
        $this->actingAs($outsider)->get($image)->assertForbidden();
    }

    public function test_private_board_add_edit_clear_and_remove_persist(): void
    {
        Storage::fake('local');
        $role = Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff']);
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach($role);
        $this->actingAs($user);
        $board = ['items' => [['id' => 'test-idea', 'title' => 'Test idea', 'category' => 'Test', 'note' => 'First note', 'images' => ['https://example.com/image.jpg']]], 'categories' => [['id' => 'custom-test', 'name' => 'Test']]];
        $this->postJson('/workspace/inspiration', $board)->assertOk();
        $board['items'][0]['note'] = 'Updated note';
        $this->postJson('/workspace/inspiration', $board)->assertOk();
        $this->getJson('/workspace/inspiration')->assertJsonPath('board.items.0.note', 'Updated note');
        $board['items'][0]['note'] = '';
        $this->postJson('/workspace/inspiration', $board)->assertOk();
        $this->getJson('/workspace/inspiration')->assertJsonPath('board.items.0.note', null);
        $board['items'] = [];
        $this->postJson('/workspace/inspiration', $board)->assertOk();
        $this->getJson('/workspace/inspiration')->assertJsonCount(0, 'board.items');
    }

    public function test_image_upload_validation_and_private_access(): void
    {
        Storage::fake('local');
        $role = Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff']);
        $owner = User::factory()->create(['is_active' => true]);
        $other = User::factory()->create(['is_active' => true]);
        $owner->roles()->attach($role);
        $other->roles()->attach($role);
        $this->actingAs($owner)->postJson('/workspace/inspiration/images', ['image' => UploadedFile::fake()->create('bad.txt', 1, 'text/plain')])->assertUnprocessable();
        $response = $this->postJson('/workspace/inspiration/images', ['image' => UploadedFile::fake()->image('test.png')])->assertCreated();
        $url = str_replace('/clients-calendar', '', $response->json('url'));
        $this->get($url)->assertOk();
        $this->get($url.'?thumbnail=1')->assertOk();
        $this->actingAs($other)->get($url)->assertNotFound();
    }
}
