<?php
namespace Database\Seeders;

use App\Models\{Permission, Role};
use Illuminate\Database\Seeder;

class WorkspaceReleaseRoleSeeder extends Seeder
{
    public function run(): void
    {
        foreach (['manager' => 'Manager', 'content-writer' => 'Content Writer'] as $slug => $name) Role::firstOrCreate(['slug' => $slug], ['name' => $name]);
        (new ViolaStaffSeeder)->run();
        $staff = ['super-admin', 'viola-staff', 'manager', 'content-writer', 'designer', 'production-team', 'employee'];
        $all = [...$staff, 'client'];
        $defaults = [
            'workspace-notes' => $all, 'workspace-profile' => $all,
            'workspace-notifications' => $all, 'workspace-search' => $all,
            'workspace-assets-download' => $all, 'workspace-reports-view' => $all,
            'workspace-reports-export' => $all,
            'workspace-ai' => ['super-admin', 'viola-staff', 'client'],
            'workspace-attendance' => $staff,
            'workspace-inspiration' => $staff,
            'workspace-passwords-add' => ['super-admin', 'viola-staff', 'manager'],
            'workspace-post-complete' => $staff,
            'workspace-spaces' => ['super-admin', 'manager', 'content-writer'],
            'view-production-team' => $staff,
            'fill-production-team' => ['super-admin', 'manager', 'production-team'],
            'view-calendar' => $all, 'view-clients' => $all,
            'edit-tasks' => ['viola-staff', 'manager', 'content-writer'],
        ];
        foreach ($defaults as $slug => $roles) {
            $permission = Permission::firstOrCreate(['slug' => $slug], ['name' => ucwords(str_replace('-', ' ', $slug)), 'group' => 'Workspace']);
            foreach (Role::whereIn('slug', $roles)->get() as $role) $role->permissions()->syncWithoutDetaching([$permission->id]);
        }
        // Additive one-time release defaults; preserve custom grants. API ceilings
        // and ownership checks still reject capabilities outside the role matrix.
    }
}
