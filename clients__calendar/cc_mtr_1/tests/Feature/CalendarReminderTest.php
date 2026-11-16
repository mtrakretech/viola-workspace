<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CalendarReminderTest extends TestCase
{
    use RefreshDatabase;

    public function test_reminder_is_private_and_notified_once(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-16 12:00:00', 'Asia/Baghdad'));
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $employee = User::factory()->create(['is_active' => true]);
        $other = User::factory()->create(['is_active' => true]);
        $client = Client::create(['name' => 'Test client', 'is_active' => true]);
        $payload = ['client_id' => $client->id, 'user_id' => $employee->id, 'note' => 'Photoshoot', 'date' => '2026-11-17', 'time' => '15:00'];
        $this->actingAs($other)->postJson('/calendar/reminders', $payload)->assertForbidden();
        $this->actingAs($admin)->postJson('/calendar/reminders', $payload)->assertRedirect();
        $reminder = DB::table('calendar_reminders')->first();
        $this->assertSame('2026-11-17 15:00:00', $reminder->remind_at);
        $this->assertCount(1, \App\Http\Controllers\CalendarReminderController::visible($employee, now()->addDay(), now()->addDay()));
        $this->assertCount(0, \App\Http\Controllers\CalendarReminderController::visible($other, now()->addDay(), now()->addDay()));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 0);
        $this->travelTo(\Carbon\Carbon::parse('2026-11-17 15:00:00', 'Asia/Baghdad'));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 1);
        $this->assertDatabaseHas('workspace_announcement_recipients', ['user_id' => $employee->id]);
        $this->assertNotNull(DB::table('calendar_reminders')->first()->delivered_at);
        $this->actingAs($admin)->postJson('/calendar/reminders', $payload)->assertUnprocessable();
    }
}
