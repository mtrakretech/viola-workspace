<?php
namespace Database\Seeders;
use App\Models\{Role, User};
use Illuminate\Database\Seeder;
class WorkspaceReleaseFixtureSeeder extends Seeder
{
    public function run(): void
    {
        if (!app()->environment('testing') || config('database.default') !== 'sqlite' || !str_ends_with((string) config('database.connections.sqlite.database'), '/roles-fixture.sqlite')) throw new \LogicException('Isolated role fixture only.');
        (new WorkspaceRoleFixtureSeeder)->run();
        foreach (['viola-staff','manager','content-writer'] as $slug) {
            $role=Role::firstOrCreate(['slug'=>$slug],['name'=>ucwords(str_replace('-',' ',$slug))]);
            $user=User::create(['name'=>'Fixture '.$role->name,'email'=>$slug.'@viola-fixture.test','password'=>getenv('VIOLA_ROLE_FIXTURE_PASSWORD'),'is_active'=>true,'email_verified_at'=>now()]);
            $user->roles()->attach($role);
        }
        (new WorkspaceReleaseRoleSeeder)->run();
    }
}
