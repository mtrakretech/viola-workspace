<?php

namespace Database\Seeders;

use App\Models\Client;
use App\Models\ProductionPlan;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class WorkspaceRoleFixtureSeeder extends Seeder
{
    public function run(): void
    {
        if (!app()->environment('testing') || config('database.default') !== 'sqlite' || !str_ends_with((string) config('database.connections.sqlite.database'), '/roles-fixture.sqlite')) {
            throw new \LogicException('Role fixtures require an isolated roles-fixture.sqlite database in the testing environment.');
        }
        $this->call([PermissionSeeder::class, RoleSeeder::class]);
        $alpha = Client::create(['name' => 'Fixture Alpha', 'is_active' => true, 'monthly_reels' => 1]);
        $beta = Client::create(['name' => 'Fixture Beta', 'is_active' => true, 'monthly_reels' => 1]);
        $alpha->forceFill(['report_studio_id' => 'report-alpha'])->save();
        $beta->forceFill(['report_studio_id' => 'report-beta'])->save();
        $password = getenv('VIOLA_ROLE_FIXTURE_PASSWORD');
        if (!is_string($password) || strlen($password) < 12) throw new \LogicException('Provide a temporary fixture password.');

        $users = [];
        foreach (['admin' => 'super-admin', 'designer' => 'designer', 'production' => 'production-team', 'owner' => 'client', 'other-owner' => 'client'] as $key => $role) {
            $user = User::create([
                'name' => 'Fixture '.ucwords(str_replace('-', ' ', $key)), 'email' => "$key@viola-fixture.test",
                'password' => $password, 'is_active' => true, 'email_verified_at' => now(),
            ]);
            $user->roles()->attach(Role::where('slug', $role)->firstOrFail()->id);
            $users[$key] = $user;
        }
        $users['designer']->workspaceClientAssignments()->attach($alpha);
        $users['production']->workspaceClientAssignments()->attach($beta);
        $users['owner']->workspaceClientAssignments()->attach($alpha);
        $users['other-owner']->workspaceClientAssignments()->attach($beta);
        $type = WorkType::firstOrCreate(['slug' => 'fixture-post'], ['name' => 'Fixture Post', 'color' => '#777777', 'is_active' => true]);
        foreach ([[$users['designer'], $alpha], [$users['production'], $beta]] as [$user, $client]) {
            Task::create(['client_id' => $client->id, 'user_id' => $user->id, 'created_by' => $users['admin']->id,
                'work_type_id' => $type->id, 'scheduled_date' => today(), 'status' => 'pending']);
        }
        $plan = ProductionPlan::create(['client_id' => $beta->id, 'month' => now('Asia/Baghdad')->format('Y-m'), 'source_count' => 1]);
        $plan->entries()->create(['position' => 1, 'recording_name' => 'Fixture waiting for editing', 'recorded_at' => today()]);
    }
}
