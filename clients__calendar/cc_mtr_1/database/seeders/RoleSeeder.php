<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\Permission;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        // Super Admin - gets ALL permissions
        $superAdmin = Role::firstOrCreate(
            ['slug' => 'super-admin'],
            ['name' => 'Super Admin', 'description' => 'Full system access']
        );
        $superAdmin->permissions()->sync(Permission::pluck('id'));

        // Employee - gets limited permissions
        $employee = Role::firstOrCreate(
            ['slug' => 'employee'],
            ['name' => 'Employee', 'description' => 'Can view own tasks and complete them']
        );
        $employeePermissions = Permission::whereIn('slug', [
            'view-own-tasks',
            'complete-tasks',
            'view-calendar',
            'view-clients',
        ])->pluck('id');
        $employee->permissions()->sync($employeePermissions);

        $client = Role::firstOrCreate(
            ['slug' => 'client'],
            ['name' => 'Client', 'description' => 'Read-only client portal access']
        );
        $client->permissions()->sync([]);
        $production = Role::firstOrCreate(['slug' => 'production-team'], ['name' => 'Production Team', 'description' => 'Production-only access to monthly tracking forms']);
        $production->permissions()->sync(Permission::whereIn('slug', ['view-production-team', 'fill-production-team'])->pluck('id'));
    }
}
