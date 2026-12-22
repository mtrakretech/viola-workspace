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

    public function test_dashboard_reminder_is_shared_but_only_assignee_is_notified(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-16 12:00:00', 'Asia/Baghdad'));
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $employee = User::factory()->create(['is_active' => true]);
        $other = User::factory()->create(['is_active' => true]);
        $client = Client::create(['name' => 'Test client', 'is_active' => true]);
        $payload = ['client_id' => $client->id, 'user_id' => $employee->id, 'note' => 'Photoshoot', 'date' => '2026-11-17', 'time' => '15:00'];
        $this->actingAs($other)->postJson('/calendar/reminders', $payload)->assertUnprocessable();
        $this->actingAs($admin)->postJson('/calendar/reminders', $payload)->assertRedirect();
        $reminder = DB::table('calendar_reminders')->first();
        $this->assertSame('2026-11-17 15:00:00', $reminder->remind_at);
        $this->assertCount(1, \App\Http\Controllers\CalendarReminderController::visible($employee, now()->addDay(), now()->addDay()));
        $this->assertCount(0, \App\Http\Controllers\CalendarReminderController::visible($other, now()->addDay(), now()->addDay()));
        $this->assertCount(1, \App\Http\Controllers\CalendarReminderController::visible($other, now()->addDay(), now()->addDay(), sharedDashboard: true));
        $this->actingAs($other)->postJson("/calendar/reminders/{$reminder->id}/complete")->assertForbidden();
        $clientRole = Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client']);
        $linkedClient = User::factory()->create(['is_active' => true, 'client_id' => $client->id]);
        $linkedClient->roles()->attach($clientRole);
        $unlinkedClient = User::factory()->create(['is_active' => true]);
        $unlinkedClient->roles()->attach($clientRole);
        $this->assertCount(0, \App\Http\Controllers\CalendarReminderController::visible($linkedClient, now()->addDay(), now()->addDay(), sharedDashboard: true));
        $this->assertCount(0, \App\Http\Controllers\CalendarReminderController::visible($unlinkedClient, now()->addDay(), now()->addDay(), sharedDashboard: true));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        // Assigning a reminder sends the assignee one notice at once; nothing else is due yet.
        $this->assertDatabaseCount('workspace_announcements', 1);
        $this->travelTo(\Carbon\Carbon::parse('2026-11-17 14:29:59', 'Asia/Baghdad'));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 1);
        $this->travelTo(\Carbon\Carbon::parse('2026-11-17 14:30:00', 'Asia/Baghdad'));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 2);
        $this->assertDatabaseCount('workspace_announcement_recipients', 2);
        $this->assertDatabaseHas('workspace_announcement_recipients', ['user_id' => $employee->id]);
        $this->assertNotNull(DB::table('calendar_reminders')->first()->delivered_at);
        $this->travelTo(\Carbon\Carbon::parse('2026-11-17 15:01:00', 'Asia/Baghdad'));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 2);
        $this->assertCount(1, \App\Http\Controllers\CalendarReminderController::visible($admin, now(), now(), true));
        // A manager can see the reminder but cannot close someone else's.
        $manager = User::factory()->create(['is_active' => true]);
        $manager->roles()->attach(Role::firstOrCreate(['slug' => 'manager'], ['name' => 'Manager']));
        $this->assertFalse(\App\Http\Controllers\CalendarReminderController::visible($manager, now(), now(), true)->first()->can_complete);
        $this->actingAs($manager)->postJson("/calendar/reminders/{$reminder->id}/complete")->assertForbidden();
        $this->assertDatabaseCount('calendar_reminders', 1);
        $this->actingAs($employee)->postJson("/calendar/reminders/{$reminder->id}/complete")->assertRedirect();
        $this->assertDatabaseCount('calendar_reminders', 0);
        $this->actingAs($admin)->postJson('/calendar/reminders', $payload)->assertUnprocessable();
    }

    public function test_custom_subject_multiple_assignees_grouping_and_delivery(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-12-01 12:00:00', 'Asia/Baghdad'));
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $a = User::factory()->create(['is_active' => true]);
        $b = User::factory()->create(['is_active' => true]);
        $payload = ['subject_name' => 'Studio appointment', 'user_ids' => [$a->id, $b->id], 'note' => 'Bring samples', 'date' => '2026-12-02', 'time' => '15:00'];
        $this->actingAs($admin)->postJson('/calendar/reminders', $payload)->assertRedirect();
        $this->assertDatabaseCount('calendar_reminders', 2);
        $visible = \App\Http\Controllers\CalendarReminderController::visible($admin, now(), now()->addDays(3), true);
        $this->assertCount(1, $visible);
        $this->assertSame('Studio appointment', $visible->first()->client);
        $this->assertCount(2, $visible->first()->employees);
        $this->assertCount(1, \App\Http\Controllers\CalendarReminderController::visible($a, now(), now()->addDays(3)));
        // Admins have the workspace overview, so they see every reminder.
        $this->assertCount(1, \App\Http\Controllers\CalendarReminderController::visible($admin, now(), now()->addDays(3)));
        $this->actingAs($admin)->postJson('/calendar/reminders', [...$payload, 'subject_name' => '   '])->assertUnprocessable();
        $this->actingAs($admin)->postJson('/calendar/reminders', [...$payload, 'user_ids' => []])->assertUnprocessable();
        $this->travelTo(\Carbon\Carbon::parse('2026-12-02 15:00:00', 'Asia/Baghdad'));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        // 2 assignment notices + 2 due reminders.
        $this->assertDatabaseCount('workspace_announcement_recipients', 4);
        $this->assertSame(2, DB::table('calendar_reminders')->whereNotNull('delivered_at')->count());
        $id = DB::table('calendar_reminders')->where('user_id', $a->id)->value('id');
        $this->travelTo(\Carbon\Carbon::parse('2026-12-02 15:01:00', 'Asia/Baghdad'));
        $this->actingAs($a)->postJson('/calendar/reminders/'.$id.'/complete')->assertRedirect();
        $this->assertDatabaseCount('calendar_reminders', 1);
    }

    public function test_super_admin_finishes_a_reminder_for_everyone_assigned(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-12-01 12:00:00', 'Asia/Baghdad'));
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $a = User::factory()->create(['is_active' => true]);
        $b = User::factory()->create(['is_active' => true]);
        $payload = ['subject_name' => 'Shoot', 'note' => 'Bring lights', 'date' => '2026-12-02', 'time' => '15:00'];
        $this->actingAs($admin)->postJson('/calendar/reminders', [...$payload, 'user_ids' => [$a->id, $b->id]])->assertRedirect();
        $this->actingAs($admin)->postJson('/calendar/reminders', [...$payload, 'user_ids' => [$admin->id, $b->id]])->assertRedirect();
        [$first, $second] = DB::table('calendar_reminders')->orderBy('id')->pluck('group_id')->unique()->values()->all();
        $id = DB::table('calendar_reminders')->where('group_id', $first)->value('id');

        // Not before its time, not even for a super admin.
        $this->actingAs($admin)->postJson("/calendar/reminders/{$id}/complete")->assertUnprocessable();
        $this->travelTo(\Carbon\Carbon::parse('2026-12-02 15:01:00', 'Asia/Baghdad'));
        $this->assertTrue(\App\Http\Controllers\CalendarReminderController::visible($admin, now(), now(), true)->every('can_complete'));
        $notices = DB::table('workspace_announcement_recipients')->count();
        $this->actingAs($admin)->postJson("/calendar/reminders/{$id}/complete")->assertRedirect();
        $this->assertSame(0, DB::table('calendar_reminders')->where('group_id', $first)->count());
        $this->assertSame($notices + 2, DB::table('workspace_announcement_recipients')->count());

        // Assigned themselves: only their own part is finished first.
        $own = DB::table('calendar_reminders')->where('group_id', $second)->where('user_id', $admin->id)->value('id');
        $this->actingAs($admin)->postJson("/calendar/reminders/{$own}/complete")->assertRedirect();
        $this->assertSame([$b->id], DB::table('calendar_reminders')->pluck('user_id')->all());
    }
}
