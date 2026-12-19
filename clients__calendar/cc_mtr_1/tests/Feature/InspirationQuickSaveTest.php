<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class InspirationQuickSaveTest extends TestCase
{
    use RefreshDatabase;

    public function test_extension_lists_categories_and_saves_one_idea(): void
    {
        Storage::fake('local');
        $staff = Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff']);
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach($staff);
        $outsider = User::factory()->create(['is_active' => true]);
        $this->actingAs($user)->postJson('/workspace/inspiration?team=1', [
            'items' => [['id' => 'old', 'title' => 'Old', 'category' => 'Coffee', 'clientId' => 'custom-coffee']],
            'categories' => [['id' => 'custom-coffee', 'name' => 'Coffee']],
        ])->assertOk();

        $this->getJson('/workspace/inspiration/categories?team=1')->assertOk()
            ->assertJsonPath('categories.0.count', 1)->assertJsonPath('canUseTeam', true);

        $this->post('/workspace/inspiration/items?team=1', [
            'image' => UploadedFile::fake()->image('pin.jpg', 40, 40),
            'category_id' => 'custom-coffee', 'title' => 'Pin', 'source_url' => 'https://www.pinterest.com/pin/1/',
        ], ['Accept' => 'application/json'])->assertCreated();

        $this->post('/workspace/inspiration/items?team=1', [
            'image' => UploadedFile::fake()->image('cover.jpg', 40, 40),
            'category_name' => '  Wedding  ', 'kind' => 'video', 'source_url' => 'https://www.pinterest.com/pin/2/',
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('category.created', true);

        $board = $this->getJson('/workspace/inspiration?team=1')->json('board');
        $this->assertSame(['Wedding', 'Coffee'], array_column($board['categories'], 'name'));
        $this->assertCount(3, $board['items']);
        $this->assertTrue($board['items'][0]['linkPreview']);
        $this->assertSame('Pin', $board['items'][1]['title']);
        $this->assertSame(3, $board['revision']);
        $this->get($board['items'][1]['images'][0])->assertNotFound(); // stored under /clients-calendar prefix
        $this->get(str_replace('/clients-calendar', '', $board['items'][1]['images'][0]))->assertOk();

        // Same name reuses the category; unknown ids are refused.
        $this->post('/workspace/inspiration/items?team=1', ['image' => UploadedFile::fake()->image('a.jpg'), 'category_name' => 'wedding'], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('category.created', false);
        $this->post('/workspace/inspiration/items?team=1', ['image' => UploadedFile::fake()->image('a.jpg'), 'category_id' => 'custom-gone'], ['Accept' => 'application/json'])
            ->assertStatus(422);

        $this->actingAs($outsider)->getJson('/workspace/inspiration/categories?team=1')->assertForbidden();
    }
}
