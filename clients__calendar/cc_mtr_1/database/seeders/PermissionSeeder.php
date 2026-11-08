<?php

namespace Database\Seeders;

use App\Models\Permission;
use Illuminate\Database\Seeder;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        $permissions = [
            ['name' => 'Manage Social Media Briefs', 'slug' => 'manage-social-briefs', 'group' => 'Social Media Brief'],
            // User management
            ['name' => 'View Users', 'slug' => 'view-users', 'group' => 'Users'],
            ['name' => 'Create Users', 'slug' => 'create-users', 'group' => 'Users'],
            ['name' => 'Edit Users', 'slug' => 'edit-users', 'group' => 'Users'],
            ['name' => 'Delete Users', 'slug' => 'delete-users', 'group' => 'Users'],

            // Role management
            ['name' => 'View Roles', 'slug' => 'view-roles', 'group' => 'Roles'],
            ['name' => 'Create Roles', 'slug' => 'create-roles', 'group' => 'Roles'],
            ['name' => 'Edit Roles', 'slug' => 'edit-roles', 'group' => 'Roles'],
            ['name' => 'Delete Roles', 'slug' => 'delete-roles', 'group' => 'Roles'],
            ['name' => 'Assign Roles', 'slug' => 'assign-roles', 'group' => 'Roles'],

            // Client management
            ['name' => 'View Clients', 'slug' => 'view-clients', 'group' => 'Clients'],
            ['name' => 'Create Clients', 'slug' => 'create-clients', 'group' => 'Clients'],
            ['name' => 'Edit Clients', 'slug' => 'edit-clients', 'group' => 'Clients'],
            ['name' => 'Delete Clients', 'slug' => 'delete-clients', 'group' => 'Clients'],

            // Task management
            ['name' => 'View All Tasks', 'slug' => 'view-all-tasks', 'group' => 'Tasks'],
            ['name' => 'View Own Tasks', 'slug' => 'view-own-tasks', 'group' => 'Tasks'],
            ['name' => 'Create Tasks', 'slug' => 'create-tasks', 'group' => 'Tasks'],
            ['name' => 'Edit Tasks', 'slug' => 'edit-tasks', 'group' => 'Tasks'],
            ['name' => 'Delete Tasks', 'slug' => 'delete-tasks', 'group' => 'Tasks'],
            ['name' => 'Complete Tasks', 'slug' => 'complete-tasks', 'group' => 'Tasks'],

            // Calendar
            ['name' => 'View Calendar', 'slug' => 'view-calendar', 'group' => 'Calendar'],
            ['name' => 'Manage Calendar', 'slug' => 'manage-calendar', 'group' => 'Calendar'],

            // Settings
            ['name' => 'View Production Team', 'slug' => 'view-production-team', 'group' => 'Production Team'],
            ['name' => 'Fill Production Team Forms', 'slug' => 'fill-production-team', 'group' => 'Production Team'],
            ['name' => 'View Settings', 'slug' => 'view-settings', 'group' => 'Settings'],
            ['name' => 'Edit Settings', 'slug' => 'edit-settings', 'group' => 'Settings'],
        ];

        foreach ($permissions as $permission) {
            Permission::firstOrCreate(['slug' => $permission['slug']], $permission);
        }
    }
}
