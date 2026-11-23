<?php
namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class ViolaStaffSeeder extends Seeder
{
    public function run(): void
    {
        $role = Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff', 'description' => 'Shared workspace overview; assigned task completion only']);
        // Preserve customized roles on subsequent runs.
        if (!$role->wasRecentlyCreated) return;
        foreach (['view-calendar', 'view-clients', 'view-own-tasks', 'view-production-team', 'complete-tasks', 'workspace-post-complete', 'workspace-ai', 'workspace-inspiration', 'workspace-assets-download', 'workspace-passwords-add', 'workspace-reports-view', 'workspace-reports-export', 'workspace-notes', 'workspace-attendance', 'workspace-profile', 'workspace-notifications', 'workspace-search'] as $slug) {
            $permission = Permission::firstOrCreate(['slug' => $slug], ['name' => ucwords(str_replace('-', ' ', $slug)), 'group' => 'Workspace']);
            $role->permissions()->syncWithoutDetaching([$permission->id]);
        }
    }
}
