<?php

namespace Tests\Feature;

use App\Http\Controllers\CalendarReminderController;
use App\Models\{Client, Role, Setting, Task, User, WorkType};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ReminderDeliveryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.workspace_support.staff_automation' => true]);
        $this->travelTo(\Carbon\Carbon::parse('2026-11-16 12:00:00', 'Asia/Baghdad'));
    }

    private function user(?string $role = null): User
    {
        $user = User::factory()->create(['is_active' => true]);
        if ($role) $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => $role]));
        return $user;
    }

    private function reminder(User $creator, User $recipient): int
    {
        $client = Client::create(['name' => 'Private client', 'is_active' => true]);
        return DB::table('calendar_reminders')->insertGetId([
            'created_by' => $creator->id, 'user_id' => $recipient->id, 'client_id' => $client->id,
            'note' => 'Private note', 'remind_at' => now(), 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function task(User $owner): Task
    {
        $client = Client::create(['name' => 'Saved client', 'is_active' => true]);
        $type = WorkType::create(['name' => 'Post', 'slug' => 'post', 'color' => '#123456', 'is_active' => true]);
        return Task::create(['user_id' => $owner->id, 'created_by' => $owner->id, 'client_id' => $client->id,
            'work_type_id' => $type->id, 'scheduled_date' => now(), 'notes' => 'Saved note']);
    }

    public function test_calendar_visibility_and_deletion_are_private_including_inactive_users(): void
    {
        $creator = $this->user('content-writer');
        $recipient = $this->user();
        $other = $this->user();
        $id = $this->reminder($creator, $recipient);
        foreach ([$recipient] as $user) {
            $this->assertCount(1, CalendarReminderController::visible($user, now(), now()));
        }
        foreach ([$other, $this->user('client')] as $user) {
            $this->assertCount(0, CalendarReminderController::visible($user, now(), now()));
            $this->actingAs($user)->deleteJson("/calendar/reminders/$id")->assertForbidden();
        }
        $this->assertCount(0, CalendarReminderController::visible($creator, now(), now()));
        $this->assertCount(1, CalendarReminderController::visible($creator, now(), now(), true));
        $recipient->update(['is_active' => false]);
        $this->assertCount(0, CalendarReminderController::visible($recipient, now(), now()));
        $this->actingAs($recipient)->deleteJson("/calendar/reminders/$id")->assertUnauthorized();
        $this->actingAs($creator)->deleteJson("/calendar/reminders/$id")->assertRedirect();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 0);
    }

    public function test_deleted_reminder_between_due_scan_and_row_lock_is_not_delivered(): void
    {
        $user = $this->user();
        $id = $this->reminder($user, $user);
        $deleted = false;
        DB::listen(function ($query) use ($id, &$deleted) {
            if (!$deleted && str_contains($query->sql, 'select "id" from "calendar_reminders"')) {
                $deleted = true;
                DB::table('calendar_reminders')->where('id', $id)->delete();
            }
        });
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertTrue($deleted);
        $this->assertDatabaseCount('workspace_announcements', 0);
    }

    public function test_calendar_stays_visible_after_delivery_until_completed(): void
    {
        $user = $this->user();
        $id = $this->reminder($user, $user);
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->travel(299)->seconds();
        $this->assertCount(1, CalendarReminderController::visible($user, now(), now()));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseHas('calendar_reminders', ['id' => $id]);
        $this->travel(1)->seconds();
        $this->assertCount(1, CalendarReminderController::visible($user, now(), now()));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseHas('calendar_reminders', ['id' => $id]);
        $this->assertDatabaseCount('workspace_announcements', 1);
        $this->assertDatabaseCount('workspace_announcement_recipients', 1);
    }

    public function test_settings_apply_to_both_types_and_push_off_keeps_inbox(): void
    {
        Setting::set('reminder_notification_title', 'Remember');
        Setting::set('reminder_notification_sound', 'bell');
        Setting::set('reminder_notification_message', '{note} for {client}');
        Setting::set('reminder_notification_push', '0');
        \Illuminate\Support\Facades\Queue::fake();
        DB::table('workspace_push_keys')->insert(['id' => 1, 'public_key' => 'test', 'private_key' => 'test', 'subject' => 'mailto:test@example.com']);
        $user = $this->user();
        DB::table('workspace_push_subscriptions')->insert(['user_id' => $user->id, 'endpoint_hash' => str_repeat('a', 64), 'subscription' => 'test']);
        $this->reminder($user, $user);
        $task = $this->task($user);
        $this->actingAs($user)->postJson("/tasks/{$task->id}/reminder", ['remind_at' => now()->addMinute()->toIso8601String()])->assertRedirect();
        $this->travel(1)->minutes();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 2);
        // Title and sound come from Settings; the due message is the fixed Kurdish text with client and time.
        foreach (['Private client', 'Saved client'] as $client) {
            $this->assertTrue(DB::table('workspace_announcements')->where(['title' => 'Remember', 'sound' => 'bell', 'action_url' => '/dashboard#reminder-due'])
                ->where('body', 'like', '%بیرت نەچێت%')->where('body', 'like', '%'.$client.'%')->exists(), $client);
        }
        $this->assertDatabaseCount('workspace_announcement_recipients', 2);
        $this->assertDatabaseCount('task_reminders', 0);
        \Illuminate\Support\Facades\Queue::assertNothingPushed();
    }

    public function test_saved_task_reminder_rescheduling_preserves_creation_and_delivers_only_latest_time(): void
    {
        $owner = $this->user();
        $task = $this->task($owner);
        $url = "/tasks/{$task->id}/reminder";
        $this->actingAs($this->user())->postJson($url, ['remind_at' => now()->addHour()->toIso8601String()])->assertForbidden();
        $this->actingAs($owner)->postJson($url, ['remind_at' => now()->toIso8601String()])->assertUnprocessable();
        $this->postJson($url, ['remind_at' => now()->addMinute()->toIso8601String()])->assertRedirect();
        $created = DB::table('task_reminders')->value('created_at');
        $this->travel(30)->seconds();
        $this->postJson($url, ['remind_at' => now()->addMinutes(2)->toIso8601String()])->assertRedirect();
        $this->assertDatabaseCount('task_reminders', 1);
        $this->assertSame($created, DB::table('task_reminders')->value('created_at'));
        $this->travel(30)->seconds();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 0);
        $this->travel(90)->seconds();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 1);
        // The old "Calendar reminder" title is shown as "🔔 Reminder".
        $this->assertTrue(DB::table('workspace_announcements')->where(['title' => '🔔 Reminder', 'sound' => 'chime'])->where('body', 'like', '%Saved client%')->exists());
    }

    public function test_task_access_is_rechecked_at_delivery_and_deleted_tasks_do_not_deliver(): void
    {
        $owner = $this->user();
        $task = $this->task($owner);
        $this->actingAs($owner)->postJson("/tasks/{$task->id}/reminder", ['remind_at' => now()->addMinute()->toIso8601String()])->assertRedirect();
        $task->update(['user_id' => $this->user()->id]);
        $this->travel(1)->minutes();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 0);
        $this->assertDatabaseCount('task_reminders', 0);
        $task->update(['user_id' => $owner->id]);
        $this->postJson("/tasks/{$task->id}/reminder", ['remind_at' => now()->addMinute()->toIso8601String()])->assertRedirect();
        $task->delete();
        $this->travel(1)->minutes();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 0);
    }
    public function test_default_push_is_queued_only_for_the_recipient_devices_once(): void
    {
        \Illuminate\Support\Facades\Queue::fake();
        DB::table('workspace_push_keys')->insert(['id' => 1, 'public_key' => 'test', 'private_key' => 'test', 'subject' => 'mailto:test@example.com']);
        $recipient = $this->user();
        $other = $this->user();
        foreach ([$recipient, $other] as $user) {
            DB::table('workspace_push_subscriptions')->insert(['user_id' => $user->id, 'endpoint_hash' => hash('sha256', (string) $user->id), 'subscription' => 'test']);
        }
        $this->reminder($other, $recipient);
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        \Illuminate\Support\Facades\Queue::assertPushed(\App\Jobs\DeliverWorkspaceWebPush::class, 1);
        \Illuminate\Support\Facades\Queue::assertPushed(\App\Jobs\DeliverWorkspaceWebPush::class, fn ($job) => $job->userId === $recipient->id && $job->afterCommit === true && $job->announcementId === DB::table('workspace_announcements')->value('id'));
    }

    public function test_inactive_and_client_recipients_are_not_sent_calendar_reminders(): void
    {
        $creator = $this->user();
        $inactive = $this->user();
        $inactive->update(['is_active' => false]);
        $this->reminder($creator, $inactive);
        $this->reminder($creator, $this->user('client'));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 0);
        $this->travel(5)->minutes();
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('calendar_reminders', 2);
    }

    public function test_visible_batches_asset_lookups_regardless_of_reminder_count(): void
    {
        $admin = $this->user('super-admin');
        $expected = [];
        for ($i = 0; $i < 12; $i++) {
            $recipient = $this->user();
            $recipient->update(['avatar' => "avatars/employee-$i.png"]);
            $id = $this->reminder($admin, $recipient);
            $client = Client::findOrFail(DB::table('calendar_reminders')->where('id', $id)->value('client_id'));
            $client->update(['main_logo_path' => "https://example.com/logo-$i.png"]);
            $expected[$id] = [$client->main_logo_url, $recipient->avatar_url];
        }
        // Warm authorization caches so the count measures reminder and asset queries.
        $admin->isClient();
        $admin->isSuperAdmin();
        DB::enableQueryLog();
        DB::flushQueryLog();
        try {
            $rows = CalendarReminderController::visible($admin, now(), now(), true);
            $this->assertCount(3, DB::getQueryLog());
        } finally {
            DB::disableQueryLog();
            DB::flushQueryLog();
        }
        $this->assertCount(12, $rows);
        foreach ($rows as $row) {
            $this->assertSame($expected[$row->id], [$row->client_logo, $row->employee_avatar]);
        }
    }

    public function test_both_reminder_types_render_all_placeholders_using_scheduled_baghdad_time(): void
    {
        Setting::set('reminder_notification_title', 'For {employee} on {date} at {time}');
        Setting::set('reminder_notification_message', '{employee}: {client} · {note} ({date} {time})');
        $creator = $this->user();
        $recipient = $this->user();
        $recipient->update(['name' => 'Recipient {client}']);
        $id = $this->reminder($creator, $recipient);
        DB::table('calendar_reminders')->where('id', $id)->update(['remind_at' => '2026-11-16 23:45:00']);
        $task = $this->task($recipient);
        $this->actingAs($recipient)->postJson("/tasks/{$task->id}/reminder", ['remind_at' => '2026-11-16T20:45:00Z'])->assertRedirect();
        // Late delivery must still describe the scheduled date, not the worker's date.
        $this->travelTo(\Carbon\Carbon::parse('2026-11-17 00:05:00', 'Asia/Baghdad'));
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        $this->assertDatabaseCount('workspace_announcements', 2);
        // Placeholders use the scheduled Baghdad date/time, even when delivered after midnight.
        foreach (['Private client', 'Saved client'] as $client) {
            $this->assertTrue(DB::table('workspace_announcements')->where('title', 'like', 'For %Recipient% on 16 Nov 2026 at 23:45')
                ->where('body', 'like', '%'.$client.' · 23:45%')->exists(), $client);
        }
        $this->assertDatabaseCount('workspace_announcement_recipients', 2);
        $this->assertSame([$recipient->id], DB::table('workspace_announcement_recipients')->distinct()->pluck('user_id')->all());
    }

}
