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

    public function test_only_the_person_who_added_a_reminder_or_a_super_admin_can_edit_it(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-12-01 12:00:00', 'Asia/Baghdad'));
        $people = collect(['manager', 'super-admin', 'editor', 'editor', 'editor'])->map(function ($slug) {
            $user = User::factory()->create(['is_active' => true]);
            $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]));
            return $user;
        });
        [$creator, $admin, $stays, $leaves, $joins] = $people;
        $client = Client::create(['name' => 'First client', 'is_active' => true]);
        $second = Client::create(['name' => 'Second client', 'is_active' => true]);
        $payload = ['client_id' => $client->id, 'user_ids' => [$stays->id, $leaves->id], 'note' => 'Opening', 'date' => '2026-12-01', 'time' => '16:00'];
        $this->actingAs($creator)->postJson('/calendar/reminders', $payload)->assertRedirect();
        $id = DB::table('calendar_reminders')->where('user_id', $stays->id)->value('id');
        $visible = fn ($user) => \App\Http\Controllers\CalendarReminderController::visible($user, now(), now(), true)->first();

        foreach ([$leaves, $stays] as $other) {
            $this->assertFalse($visible($other)->can_edit);
            $this->actingAs($other)->getJson("/calendar/reminders/{$id}")->assertForbidden();
            $this->actingAs($other)->putJson("/calendar/reminders/{$id}", $payload)->assertForbidden();
        }
        $this->assertTrue($visible($admin)->can_edit);
        $this->actingAs($admin)->putJson("/calendar/reminders/{$id}", ['note' => 'Corrected'] + $payload)->assertRedirect();
        $this->assertSame([$creator->id], DB::table('calendar_reminders')->where('note', 'Corrected')->distinct()->pluck('created_by')->all());
        $this->assertTrue($visible($creator)->can_edit);
        $this->assertObjectNotHasProperty('created_by', $visible($creator));
        $this->actingAs($creator)->getJson("/calendar/reminders/{$id}")->assertOk()->assertJsonPath('reminder.time', '16:00')->assertJsonPath('reminder.user_ids', [$stays->id, $leaves->id])->assertJsonPath('can_assign', true);

        // Note only: same time, so nobody is asked again. The new person gets the usual notice.
        DB::table('calendar_reminders')->update(['delivered_at' => now()]);
        $notices = DB::table('workspace_announcements')->count();
        $this->putJson("/calendar/reminders/{$id}", ['note' => 'Opening day', 'user_ids' => [$stays->id, $joins->id]] + $payload)->assertRedirect();
        $this->assertDatabaseHas('calendar_reminders', ['id' => $id, 'note' => 'Opening day', 'delivered_at' => now()]);
        $this->assertDatabaseHas('calendar_reminders', ['user_id' => $joins->id, 'note' => 'Opening day', 'delivered_at' => null]);
        $this->assertDatabaseMissing('calendar_reminders', ['user_id' => $leaves->id]);
        $this->assertDatabaseHas('reminder_history', ['user_id' => $leaves->id, 'status' => 'removed', 'closed_by' => $creator->id]);
        $this->assertSame($notices + 1, DB::table('workspace_announcements')->count());
        $this->assertSame(1, DB::table('calendar_reminders')->distinct()->count('group_id'));

        // A new time is asked again, but it must be in the future.
        $both = ['user_ids' => [$stays->id, $joins->id]] + $payload;
        $this->putJson("/calendar/reminders/{$id}", ['time' => '11:00'] + $both)->assertJsonValidationErrors('time');
        $this->putJson("/calendar/reminders/{$id}", ['time' => '18:00'] + $both)->assertRedirect();
        $this->assertDatabaseHas('calendar_reminders', ['id' => $id, 'remind_at' => '2026-12-01 18:00:00', 'delivered_at' => null]);

        // Its text can still be corrected after its time. Another client gives the iPhone a new card (new id).
        $this->travelTo(\Carbon\Carbon::parse('2026-12-01 19:00:00', 'Asia/Baghdad'));
        $this->putJson("/calendar/reminders/{$id}", ['time' => '18:00', 'client_id' => $second->id] + $both)->assertRedirect();
        $this->assertDatabaseMissing('calendar_reminders', ['id' => $id]);
        $this->assertSame(2, DB::table('calendar_reminders')->where('client_id', $second->id)->where('remind_at', '2026-12-01 18:00:00')->count());
    }

    public function test_the_person_who_added_it_finishes_it_for_everyone(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-12-01 12:00:00', 'Asia/Baghdad'));
        [$creator, $a, $b] = collect(['manager', 'editor', 'editor'])->map(function ($slug) {
            $user = User::factory()->create(['is_active' => true]);
            $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]));
            return $user;
        });
        $this->actingAs($creator)->postJson('/calendar/reminders', ['subject_name' => 'Shoot', 'user_ids' => [$a->id, $b->id], 'note' => 'Bring lights', 'date' => '2026-12-01', 'time' => '15:00'])->assertRedirect();
        $this->travelTo(\Carbon\Carbon::parse('2026-12-01 15:01:00', 'Asia/Baghdad'));
        $this->assertTrue(\App\Http\Controllers\CalendarReminderController::visible($creator, now(), now(), true)->first()->can_complete);
        $this->postJson('/calendar/reminders/'.DB::table('calendar_reminders')->value('id').'/complete')->assertRedirect();
        $this->assertDatabaseCount('calendar_reminders', 0);
    }

    public function test_staff_who_cannot_assign_edit_their_own_reminder(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-12-01 12:00:00', 'Asia/Baghdad'));
        $staff = User::factory()->create(['is_active' => true]);
        $other = User::factory()->create(['is_active' => true]);
        $payload = ['subject_name' => 'Bank', 'note' => 'Call', 'date' => '2026-12-01', 'time' => '16:00'];
        $this->actingAs($staff)->postJson('/calendar/reminders', $payload)->assertRedirect();
        $id = DB::table('calendar_reminders')->value('id');
        $this->getJson("/calendar/reminders/{$id}")->assertOk()->assertJsonPath('employees', []);
        $this->putJson("/calendar/reminders/{$id}", ['note' => 'Call again', 'user_ids' => [$other->id]] + $payload)->assertRedirect();
        $this->assertDatabaseCount('calendar_reminders', 1);
        $this->assertDatabaseHas('calendar_reminders', ['id' => $id, 'user_id' => $staff->id, 'note' => 'Call again', 'subject_name' => 'Bank']);
    }
}
