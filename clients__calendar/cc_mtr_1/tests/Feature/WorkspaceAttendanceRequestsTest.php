<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WorkspaceAttendanceRequestsTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_share_one_chat_without_exposing_private_requests(): void
    {
        $base = '/workspace/attendance/requests';
        $staff = Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff']);
        $sender = User::factory()->create(['is_active' => true]);
        $reader = User::factory()->create(['is_active' => true]);
        $client = User::factory()->create(['is_active' => true]);
        $sender->roles()->attach($staff);
        $reader->roles()->attach($staff);
        $client->roles()->attach(Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client']));

        $this->actingAs($sender)->postJson("$base/chat", ['body' => 'Hello team'])->assertCreated();
        $this->postJson($base, ['kind' => 'hours', 'body' => 'Private detail'])->assertUnprocessable()->assertJsonValidationErrors('proof');
        \Illuminate\Support\Facades\Storage::fake('local');
        $proof = \Illuminate\Http\UploadedFile::fake()->createWithContent('proof.jpg', hex2bin('ffd8ffe000104a46494600010100000100010000ffd9'));
        $this->post($base, ['kind' => 'hours', 'body' => 'Private detail', 'proof' => $proof], ['Accept' => 'application/json'])->assertCreated();
        $this->assertDatabaseHas('workspace_attendance_requests', [
            'user_id' => $sender->id, 'start_date' => now('Asia/Baghdad')->toDateString(), 'status' => 'pending',
        ]);
        $this->actingAs($reader)->getJson("$base/chat")->assertOk()
            ->assertJsonCount(1, 'messages')->assertJsonPath('messages.0.body', 'Hello team');
        $this->getJson($base)->assertOk()->assertJsonCount(0, 'items.data');
        $this->actingAs($client)->getJson("$base/chat")->assertForbidden();
        $this->postJson("$base/chat", ['body' => 'Hello'])->assertForbidden();
    }

    public function test_private_requests_and_manager_approved_punch_recording(): void
    {
        $base = '/workspace/attendance/requests';
        $permission = Permission::firstOrCreate(['slug' => 'workspace-attendance'], ['name' => 'View attendance']);
        $employee = User::factory()->create(['is_active' => true, 'attendance_employee_id' => '0042']);
        $other = User::factory()->create(['is_active' => true]);
        $manager = User::factory()->create(['is_active' => true]);
        $employee->permissions()->attach($permission);
        $other->permissions()->attach($permission);
        $manager->roles()->attach(Role::firstOrCreate(['slug' => 'manager'], ['name' => 'Manager']));
        config(['services.attendance.punch_token' => 'test-credential']);
        Http::fake(['atten.mtrsoft.work/*' => Http::response(['recorded' => true])]);

        \Illuminate\Support\Facades\Storage::fake('local');
        $proof = \Illuminate\Http\UploadedFile::fake()->createWithContent('proof.jpg', hex2bin('ffd8ffe000104a46494600010100000100010000ffd9'));
        $this->travelTo(\Carbon\Carbon::parse('2026-11-01T10:10:24+03:00'));
        $id = $this->actingAs($employee)->post($base, [
            'kind' => 'check_in', 'body' => 'Working off-site', 'proof' => $proof,
        ], ['Accept' => 'application/json'])->assertCreated()->json('id');
        $this->postJson("$base/$id/decision", ['decision' => 'approved'])->assertForbidden();
        $this->actingAs($other)->getJson("$base/$id/messages")->assertNotFound();
        $this->get("$base/$id/proof?preview=1")->assertNotFound();
        $this->actingAs($manager)->get("$base/$id/proof")->assertDownload('attendance-proof.jpg');
        $this->get("$base/$id/proof?preview=1")->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->getJson($base)->assertJsonPath('items.data.0.has_photo', true);
        Http::assertNothingSent();

        $this->actingAs($manager)->postJson("$base/$id/messages", ['body' => 'Verified'])->assertCreated();
        $this->postJson("$base/$id/decision", ['decision' => 'approved'])->assertOk()->assertJsonPath('status', 'approved');
        // Approving twice is harmless: it returns the status and records nothing again.
        $this->postJson("$base/$id/decision", ['decision' => 'approved'])->assertOk()->assertJsonPath('status', 'approved');
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => $request['request_id'] === $id && $request['employee_id'] === '0042'
            && $request['kind'] === 'check_in' && $request['timestamp'] === '2026-11-01T10:10:24');

        $this->actingAs($employee)->getJson("$base/$id/messages")
            ->assertOk()->assertJsonPath('status', 'approved')->assertJsonPath('has_proof', true)->assertJsonCount(2, 'messages');

        $this->getJson($base)->assertOk()
            ->assertJsonPath('items.data.0.approval.name', $manager->name)
            ->assertJsonPath('items.data.0.approval.at', '2026-11-01T10:10:24+03:00');

        $leave = $this->postJson($base, [
            'kind' => 'time_off', 'start_date' => '2026-12-10', 'end_date' => '2026-12-11', 'body' => 'Personal leave',
        ])->assertCreated()->json('id');
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->actingAs($admin)->getJson($base)->assertOk()->assertJsonPath('reviewer', true);
        $this->postJson("$base/$leave/decision", ['decision' => 'approved'])->assertOk();
        $this->assertDatabaseHas('workspace_attendance_requests', ['id' => $leave, 'end_date' => '2026-12-11', 'status' => 'approved']);
        Http::assertSentCount(1);
    }
}
