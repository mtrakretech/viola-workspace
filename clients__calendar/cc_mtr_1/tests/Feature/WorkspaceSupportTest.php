<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use App\Support\DailyStaffNotifications;
use App\Support\ReminderDelivery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkspaceSupportTest extends TestCase
{
    use RefreshDatabase;

    private function member(string $role): User
    {
        $user = User::factory()->create(['is_active' => true, 'email_verified_at' => now()]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => ucfirst($role)]));
        return $user;
    }

    public function test_client_chat_approval_and_assigned_replies(): void
    {
        $client = $this->member('client');
        $manager = $this->member('manager');
        $designer = $this->member('designer');
        $producer = $this->member('production-team');

        $created = $this->actingAs($client)->postJson('/workspace/support', [
            'topic' => 'post', 'language' => 'ckb', 'body' => 'A fixture request.',
        ])->assertCreated();
        $id = $created->json('id');
        $this->assertDatabaseHas('workspace_announcement_recipients', ['user_id' => $manager->id]);
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['user_id' => $designer->id]);
        $this->postJson("/workspace/support/$id/reply", ['body' => 'Before approval'])->assertForbidden();
        $this->actingAs($designer)->getJson("/workspace/support/$id")->assertNotFound();
        $this->postJson("/workspace/support/$id/approve", [])->assertForbidden();
        $this->actingAs($manager)->postJson("/workspace/support/$id/approve", [])->assertOk();
        $this->assertDatabaseHas('workspace_announcement_recipients', ['user_id' => $designer->id]);
        $this->actingAs($producer)->getJson("/workspace/support/$id")->assertNotFound();
        $this->actingAs($designer)->postJson("/workspace/support/$id/reply", ['body' => 'A fixture reply.'])->assertOk();
        $this->actingAs($client)->getJson("/workspace/support/$id")->assertJsonPath('messages.1.body', 'A fixture reply.');
    }

    public function test_manager_can_choose_a_role_and_a_specific_person(): void
    {
        $manager = $this->member('manager');
        $producer = $this->member('production-team');
        $designer = $this->member('designer');
        $outsider = $this->member('designer');
        $id = $this->actingAs($manager)->postJson('/workspace/support', [
            'topic' => 'direct', 'language' => 'en', 'body' => 'Fixture chat',
            'roles' => ['production-team'], 'users' => [$designer->id],
        ])->assertCreated()->json('id');

        $this->actingAs($producer)->getJson("/workspace/support/$id")->assertOk();
        $this->actingAs($designer)->getJson("/workspace/support/$id")->assertOk();
        $this->actingAs($outsider)->getJson("/workspace/support/$id")->assertNotFound();
    }

    public function test_automatic_staff_alerts_and_friday_client_reminders_are_suppressed(): void
    {
        $staff = $this->member('viola-staff');
        $client = $this->member('client');
        $this->travelTo(now('Asia/Baghdad')->next('Friday')->setTime(10, 10));
        $this->assertSame(0, DailyStaffNotifications::run());
        ReminderDelivery::send($staff->id, $staff->id, 'Fixture', '', '', now()->toDateTimeString());
        ReminderDelivery::send($staff->id, $client->id, 'Fixture', '', '', now()->toDateTimeString());
        // Automatic daily alerts stay off on Friday; a staff member's own reminder still arrives; clients get none.
        $this->assertDatabaseCount('workspace_announcements', 1);
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['user_id' => $client->id]);
        $this->travel(1)->day();
        ReminderDelivery::send($staff->id, $client->id, 'Fixture', '', '', now()->toDateTimeString());
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['user_id' => $client->id]);
    }
}
