<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Client;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Carbon\Carbon;
use Faker\Factory as Faker;

class DemoSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $faker = Faker::create();

        // Target active super admin or any user to assign tasks to
        $users = User::all();
        if ($users->isEmpty()) {
            return;
        }

        $workTypes = WorkType::all();
        if ($workTypes->isEmpty()) {
            return;
        }

        // Create 10 fake clients
        $clients = [];
        for ($i = 0; $i < 10; $i++) {
            $clients[] = Client::create([
                'name' => $faker->company,
            ]);
        }

        $start_date = Carbon::parse('2026-03-09');
        $end_date = Carbon::parse('2026-03-13');

        // Create 30 random tasks distributed between March 9 and March 13
        for ($i = 0; $i < 30; $i++) {
            $randomDate = clone $start_date;
            $randomDate->addDays(rand(0, $end_date->diffInDays($start_date)));

            $hasPrepare = rand(0, 1) === 1; // 50% chance to have a prepare date
            $prepareDate = null;
            if ($hasPrepare) {
                // Prepare date is 1-3 days before the post date
                $prepareDate = (clone $randomDate)->subDays(rand(1, 3));
            }

            Task::create([
                'client_id' => $faker->randomElement($clients)->id,
                'work_type_id' => $faker->randomElement($workTypes)->id,
                'user_id' => $faker->randomElement($users)->id,
                'created_by' => $faker->randomElement($users)->id,
                'scheduled_date' => $randomDate,
                'prepare_date' => $prepareDate,
                'status' => rand(0, 1) ? 'pending' : 'completed',
                'prepare_status' => $hasPrepare ? (rand(0, 1) ? 'pending' : 'completed') : 'pending',
                'notes' => rand(0, 1) ? $faker->sentence : null,
            ]);
        }
    }
}
