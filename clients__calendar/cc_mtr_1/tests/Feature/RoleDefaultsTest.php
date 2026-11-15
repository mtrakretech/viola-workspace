<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoleDefaultsTest extends TestCase
{
    use RefreshDatabase;

    public function test_workspace_permission_defaults_are_assigned_once_and_remain_editable(): void
    {
        foreach (['super-admin', 'designer', 'production-team', 'client'] as $slug) Role::firstOrCreate(['slug' => $slug], ['name' => $slug]);
        $this->seed(\Database\Seeders\WorkspacePermissionSeeder::class);
        $designer = Role::where('slug', 'designer')->firstOrFail();
        $client = Role::where('slug', 'client')->firstOrFail();
        $this->assertTrue($designer->permissions()->where('slug', 'workspace-memory')->exists());
        $this->assertFalse($client->permissions()->where('slug', 'workspace-memory')->exists());
        $this->assertTrue($client->permissions()->where('slug', 'workspace-notes')->exists());
        $designer->permissions()->detach(Permission::where('slug', 'workspace-memory')->value('id'));
        $this->seed(\Database\Seeders\WorkspacePermissionSeeder::class);
        $this->assertFalse($designer->permissions()->where('slug', 'workspace-memory')->exists());
    }

    public function test_reseeding_preserves_administrator_role_permission_changes(): void
    {
        $permission = Permission::firstOrCreate(['slug' => 'view-calendar'], ['name' => 'View Calendar']);
        foreach (['designer', 'production-team', 'client', 'employee'] as $slug) {
            $role = Role::firstOrCreate(['slug' => $slug], ['name' => $slug]);
            $role->permissions()->sync([$permission->id]);
        }
        $this->seed(RoleSeeder::class);
        foreach (['designer', 'production-team', 'client', 'employee'] as $slug) {
            $this->assertSame([$permission->id], Role::where('slug', $slug)->firstOrFail()->permissions()->pluck('permissions.id')->all());
        }
    }
}
