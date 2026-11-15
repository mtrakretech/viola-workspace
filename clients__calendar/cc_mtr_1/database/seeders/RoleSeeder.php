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
        if ($employee->wasRecentlyCreated) $employee->permissions()->sync($employeePermissions);
        $designer = Role::firstOrCreate(['slug' => 'designer'], ['name' => 'Designer', 'description' => 'Assigned clients and Calendar post completion']);
        if ($designer->wasRecentlyCreated) $designer->permissions()->sync($employeePermissions);

        $client = Role::firstOrCreate(
            ['slug' => 'client'],
            ['name' => 'Client', 'description' => 'Read-only client portal access']
        );
        if ($client->wasRecentlyCreated) $client->permissions()->sync([]);
        $production = Role::firstOrCreate(['slug' => 'production-team'], ['name' => 'Production Team', 'description' => 'Production tracking and assigned Calendar work']);
        if ($production->wasRecentlyCreated) $production->permissions()->sync(Permission::whereIn('slug', ['view-production-team', 'fill-production-team', 'view-own-tasks', 'complete-tasks', 'view-calendar', 'view-clients'])->pluck('id'));
    }
}
