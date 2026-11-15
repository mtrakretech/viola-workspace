<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class WorkspacePermissionSeeder extends Seeder
{
    public function run(): void
    {
        $staff = ['super-admin', 'designer', 'production-team'];
        $all = [...$staff, 'client'];
        $defaults = [
            'workspace-spaces' => [...$staff, 'content-writer'],
            'workspace-post-complete' => $staff,
            'workspace-ai' => $all,
            'workspace-memory' => $staff,
            'workspace-developer' => $staff,
            'workspace-inspiration' => $staff,
            'workspace-assets-download' => $all,
            'workspace-assets-upload' => ['super-admin', 'production-team'],
            'workspace-passwords-add' => $staff,
            'workspace-passwords-manage' => ['super-admin'],
            'workspace-reports-view' => $all,
            'workspace-reports-export' => $staff,
            'workspace-fonts' => $staff,
            'workspace-notes' => $all,
            'workspace-attendance' => $staff,
            'workspace-profile' => $all,
            'workspace-notifications' => $all,
            'workspace-search' => $all,
        ];
        foreach ($defaults as $slug => $roles) {
            $permission = Permission::firstOrCreate(['slug' => $slug], ['name' => ucwords(str_replace('-', ' ', $slug)), 'group' => 'Workspace']);
            // Apply defaults once; later seeding must preserve administrator choices.
            if (!$permission->wasRecentlyCreated) continue;
            foreach (Role::whereIn('slug', $roles)->get() as $role) {
                $role->permissions()->syncWithoutDetaching([$permission->id]);
            }
        }
    }
}
