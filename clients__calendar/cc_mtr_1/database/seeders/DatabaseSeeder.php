<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            PermissionSeeder::class,
            RoleSeeder::class,
            WorkspacePermissionSeeder::class,
            WorkspaceReleaseRoleSeeder::class,
            WorkTypeSeeder::class,
            SettingSeeder::class,
            SuperAdminSeeder::class,
        ]);
    }
}
