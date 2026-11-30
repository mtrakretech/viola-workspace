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

        $id = $this->actingAs($employee)->postJson($base, [
            'kind' => 'check_in', 'start_date' => '2026-11-01', 'time' => '10:10', 'body' => 'Working off-site',
        ])->assertCreated()->json('id');
        $this->postJson("$base/$id/decision", ['decision' => 'approved'])->assertForbidden();
        $this->actingAs($other)->getJson("$base/$id/messages")->assertNotFound();
        Http::assertNothingSent();

        $this->actingAs($manager)->postJson("$base/$id/messages", ['body' => 'Verified'])->assertCreated();
        $this->postJson("$base/$id/decision", ['decision' => 'approved'])->assertOk()->assertJsonPath('status', 'approved');
        $this->postJson("$base/$id/decision", ['decision' => 'approved'])->assertConflict();
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => $request['request_id'] === $id && $request['employee_id'] === '0042'
            && $request['kind'] === 'check_in' && $request['timestamp'] === '2026-11-01T10:10:00');

        $this->actingAs($employee)->getJson("$base/$id/messages")
            ->assertOk()->assertJsonPath('status', 'approved')->assertJsonCount(2, 'messages');

        $leave = $this->postJson($base, [
            'kind' => 'time_off', 'start_date' => '2026-12-10', 'end_date' => '2026-12-11', 'body' => 'Personal leave',
        ])->assertCreated()->json('id');
        $this->actingAs($manager)->postJson("$base/$leave/decision", ['decision' => 'approved'])->assertOk();
        $this->assertDatabaseHas('workspace_attendance_requests', ['id' => $leave, 'end_date' => '2026-12-11', 'status' => 'approved']);
        Http::assertSentCount(1);
    }
}
