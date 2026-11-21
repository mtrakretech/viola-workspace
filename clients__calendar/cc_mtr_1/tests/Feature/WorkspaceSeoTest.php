<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkspaceSeoTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_super_admin_can_save_public_metadata(): void
    {
        $url = '/workspace/seo';
        $metadata = [
            'title' => 'Studio & Workspace',
            'description' => 'Creative projects',
            'favicon' => 'https://example.test/icon.png',
            'image' => 'https://example.test/share.png',
            'image_alt' => 'Studio logo',
            'canonical' => 'https://workspace.example.test/',
            'theme_color' => '#192232',
            'robots' => 'noindex',
        ];

        $this->postJson($url, $metadata)->assertForbidden();
        $member = User::factory()->create(['is_active' => true]);
        $this->actingAs($member)->postJson($url, $metadata)->assertForbidden();

        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->actingAs($admin)->postJson($url, $metadata)->assertOk()->assertExactJson($metadata);
        $this->postJson($url, array_replace($metadata, ['favicon' => 'http://example.test/icon.png']))
            ->assertUnprocessable()->assertJsonValidationErrors('favicon');

        auth()->forgetGuards();
        $this->flushSession();
        $this->getJson($url)->assertOk()->assertExactJson($metadata);
    }
}
