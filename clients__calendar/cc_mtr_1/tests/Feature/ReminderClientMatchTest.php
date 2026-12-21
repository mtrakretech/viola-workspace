<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ReminderClientMatchTest extends TestCase
{
    use RefreshDatabase;

    public function test_typed_title_matching_a_client_links_that_client(): void
    {
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $client = Client::create(['name' => 'AL FARABI CAFE', 'is_active' => true]);
        $this->actingAs($admin)->post('/calendar/reminders', [
            'subject_name' => '  al  farabi cafe ', 'user_ids' => [$admin->id], 'note' => 'Opening Day',
            'date' => now('Asia/Baghdad')->addDay()->toDateString(), 'time' => '16:00',
        ])->assertSessionHasNoErrors();
        $row = DB::table('calendar_reminders')->latest('id')->first();
        $this->assertSame($client->id, (int) $row->client_id);
        $this->assertNull($row->subject_name);
    }
}
