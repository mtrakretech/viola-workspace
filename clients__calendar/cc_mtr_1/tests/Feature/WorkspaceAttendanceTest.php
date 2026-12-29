<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WorkspaceAttendanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_attendance_requires_an_employee_link_and_unlinking_revokes_access(): void
    {
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response($this->fixture())]);
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client']));
        $this->actingAs($user)->getJson('/workspace/attendance/today')->assertForbidden();
        $this->grantAttendance($user);
        $this->getJson('/workspace/attendance/today')->assertForbidden();
        Http::assertNothingSent();
        $user->update(['attendance_employee_id' => '00000001']);
        $this->getJson('/workspace/attendance/today')->assertOk()->assertJsonPath('state', 'ready');
        $user->permissions()->detach();
        $this->getJson('/workspace/attendance/today')->assertOk();
        $user->update(['attendance_employee_id' => null]);
        $this->getJson('/workspace/attendance/today')->assertForbidden();
        $this->getJson('/workspace/attendance/employees')->assertForbidden();
    }

    public function test_designer_and_production_work_time_cannot_select_another_employee(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-10T12:00:00Z'));
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response($this->fixture())]);
        foreach (['designer', 'production-team'] as $slug) {
            $user = User::factory()->create(['is_active' => true, 'attendance_employee_id' => '00000001']);
            $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]));
            $this->grantAttendance($user);
            $this->actingAs($user)->getJson('/workspace/attendance/today?employee_id=1&user_id=999')
                ->assertOk()->assertJsonPath('state', 'ready')->assertJsonPath('seconds', 7200)
                ->assertJsonMissingPath('employees')->assertJsonMissingPath('records');
            $this->getJson('/workspace/attendance/employees')->assertForbidden();
            $user->update(['attendance_employee_id' => null]);
        }
    }

    public function test_only_managers_and_super_admins_can_read_team_work_time(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-10T12:00:00Z'));
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response($this->fixture())]);
        $worker = User::factory()->create(['is_active' => true, 'attendance_employee_id' => '00000001']);
        $this->actingAs($worker)->getJson('/workspace/attendance/team-today')->assertForbidden();
        $manager = User::factory()->create(['is_active' => true]);
        $manager->roles()->attach(Role::firstOrCreate(['slug' => 'manager'], ['name' => 'Manager']));
        $this->actingAs($manager)->getJson('/workspace/attendance/team-today')->assertOk()
            ->assertJsonPath('items.0.id', $worker->id)->assertJsonPath('items.0.seconds', 7200)
            ->assertJsonCount(1, 'items');
        $this->actingAs($this->admin())->getJson('/workspace/attendance/team-today')->assertOk()
            ->assertJsonPath('items.0.id', $worker->id)->assertJsonCount(1, 'items');
        $this->travelTo(\Carbon\Carbon::parse('2026-11-11T12:00:00Z'));
        $this->getJson('/workspace/attendance/team-today')->assertOk()->assertJsonPath('items.0.seconds', null)
            ->assertJsonPath('items.1.seconds', null);
    }

    public function test_team_work_time_displays_effective_corrected_punches(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-10T20:00:00+03:00'));
        $payload = $this->fixture();
        $payload['records'][0]['arrival'] = '2026-11-10T10:00:45';
        $payload['records'][0]['departure'] = '2026-11-10T18:07:00';
        $payload['punches'] = [['employee_id' => '00000001', 'timestamp' => '2026-11-10T10:16:00']];
        Http::fake(['atten.mtrsoft.work/*' => Http::response($payload)]);
        User::factory()->create(['is_active' => true, 'attendance_employee_id' => '00000001']);

        $this->actingAs($this->admin())->getJson('/workspace/attendance/team-today')
            ->assertOk()
            ->assertJsonPath('items.0.arrival', '2026-11-10T10:00:45')
            ->assertJsonPath('items.0.departure', '2026-11-10T18:07:00');
    }

    private function grantAttendance(User $user): void
    {
        $permission = \App\Models\Permission::firstOrCreate(['slug' => 'workspace-attendance'], ['name' => 'View own attendance']);
        $user->permissions()->syncWithoutDetaching([$permission->id]);
    }

    private function fixture(): array
    {
        return [
            'timezone' => 'Asia/Baghdad',
            'employees' => [['employee_id' => '00000001', 'name' => 'Worker'], ['employee_id' => '1', 'name' => 'Another worker']],
            'records' => [
                ['employee_id' => '00000001', 'date' => '2026-11-10', 'seconds' => 7200, 'status' => 'Manually corrected', 'verified_overtime_seconds' => 600],
                ['employee_id' => '1', 'date' => '2026-11-10', 'seconds' => 32000, 'status' => 'Checked in'],
                ['employee_id' => '00000001', 'date' => '2026-11-09', 'seconds' => 8000, 'status' => 'Checked out'],
            ],
            'punches' => [['private' => 'must not reach browser']],
        ];
    }

    private function admin(): User
    {
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        return $admin;
    }

    public function test_today_uses_baghdad_date_exact_string_id_and_corrected_seconds_only(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-09T22:30:00Z'));
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response($this->fixture())]);
        $user = User::factory()->create(['is_active' => true, 'attendance_employee_id' => '00000001']);
        $this->grantAttendance($user);
        $this->actingAs($user)->getJson('/workspace/attendance/today?employee_id=1')
            ->assertOk()->assertJsonPath('date', '2026-11-10')->assertJsonPath('seconds', 7200)
            ->assertJsonPath('estimated', false)->assertJsonMissingPath('employees')->assertJsonMissingPath('punches')
            ->assertJsonMissingPath('records')->assertHeader('Cache-Control', 'no-store, private');
        $user->update(['attendance_employee_id' => '1']);
        $this->getJson('/workspace/attendance/today')->assertJsonPath('seconds', 32000)->assertJsonPath('estimated', true);
    }

    public function test_guests_inactive_clients_and_staff_cannot_read_roster(): void
    {
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake();
        $this->getJson('/workspace/attendance/today')->assertUnauthorized();
        $this->getJson('/workspace/attendance/employees')->assertUnauthorized();
        $staff = User::factory()->create(['is_active' => true]);
        $this->actingAs($staff)->getJson('/workspace/attendance/employees')->assertForbidden();
        $staff->roles()->attach(Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client']));
        $this->getJson('/workspace/attendance/today')->assertForbidden();
        $inactive = User::factory()->create(['is_active' => false]);
        $this->actingAs($inactive)->getJson('/workspace/attendance/today')->assertUnauthorized();
        Http::assertNothingSent();
    }

    public function test_a_corrected_arrival_keeps_counting_until_the_departure(): void
    {
        // 15:00 in Baghdad. After a correction the provider sends "Awaiting departure" with no seconds.
        $this->travelTo(\Carbon\Carbon::parse('2026-11-10T12:00:00Z'));
        config(['services.attendance.management_token' => str_repeat('a', 64)]);
        $corrected = ['employee_id' => '00000001', 'date' => '2026-11-10', 'seconds' => 0, 'status' => 'Awaiting departure', 'arrival' => '2026-11-10T12:30:00', 'departure' => null];
        $data = $this->fixture();
        // A day that is over does not count on.
        $data['records'] = [$corrected, ['employee_id' => '1', 'date' => '2026-11-09', 'arrival' => '2026-11-09T12:30:00'] + $corrected];
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => function () use (&$data) { return Http::response($data); }]);
        $user = User::factory()->create(['is_active' => true, 'attendance_employee_id' => '00000001']);
        $this->grantAttendance($user);

        $this->actingAs($user)->getJson('/workspace/attendance/today')->assertOk()->assertJsonPath('seconds', 9000)
            ->assertJsonPath('estimated', true)->assertJsonPath('arrival', '2026-11-10T12:30:00')->assertJsonPath('departure', null);
        $this->actingAs($this->admin())->getJson('/workspace/attendance/team-today')->assertOk()
            ->assertJsonPath('items.0.seconds', 9000)->assertJsonPath('items.0.estimated', true);
        $this->getJson('/workspace/attendance/manage?date=2026-11-10')->assertOk()
            ->assertJsonPath('records.0.seconds', 9000)->assertJsonPath('records.0.status', 'Checked in')
            ->assertJsonPath('records.1.seconds', 0)->assertJsonPath('records.1.status', 'Awaiting departure');

        // With a departure the provider's own total stands still.
        $data['records'] = [['seconds' => 7200, 'status' => 'Manually corrected', 'departure' => '2026-11-10T14:30:00'] + $corrected];
        \App\Services\Attendance::forget();
        $this->actingAs($user)->getJson('/workspace/attendance/today')->assertJsonPath('seconds', 7200)
            ->assertJsonPath('estimated', false)->assertJsonPath('departure', '2026-11-10T14:30:00');
    }

    public function test_checked_out_total_remains_available_without_running(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-10T12:00:00Z'));
        $data = $this->fixture();
        $data['records'] = [['employee_id' => '00000001', 'date' => '2026-11-10', 'seconds' => 29400, 'status' => 'Checked out']];
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response($data)]);
        $user = User::factory()->create(['is_active' => true, 'attendance_employee_id' => '00000001']);
        $this->grantAttendance($user);
        $this->actingAs($user)->getJson('/workspace/attendance/today')->assertOk()
            ->assertJsonPath('state', 'ready')->assertJsonPath('seconds', 29400)->assertJsonPath('estimated', false);
    }

    public function test_unlinked_empty_missing_and_upstream_failures_are_distinct(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-10T12:00:00Z'));
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake();
        $user = User::factory()->create(['is_active' => true]);
        $this->grantAttendance($user);
        $this->actingAs($user)->getJson('/workspace/attendance/today')->assertForbidden();
        $this->actingAs($this->admin())->getJson('/workspace/attendance/today')->assertOk()->assertJsonPath('state', 'unlinked')->assertJsonMissingPath('seconds');
        Http::assertNothingSent();
        $user->update(['attendance_employee_id' => '00000001']);
        $this->actingAs($user);
        $data = $this->fixture();
        $data['records'] = [];
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response($data)]);
        $this->getJson('/workspace/attendance/today')->assertJsonPath('seconds', 0)->assertJsonPath('estimated', false);
        $user->update(['attendance_employee_id' => 'deleted']);
        $this->getJson('/workspace/attendance/today')->assertJsonPath('state', 'missing')->assertJsonMissingPath('seconds');
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response([], 503)]);
        $this->getJson('/workspace/attendance/today')->assertStatus(502)->assertJsonMissingPath('seconds');
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response(['timezone' => 'UTC'])]);
        $this->getJson('/workspace/attendance/today')->assertStatus(502);
    }

    public function test_only_admin_can_link_valid_unique_employees_and_unlink(): void
    {
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response($this->fixture())]);
        $admin = $this->admin();
        $worker = User::factory()->create(['is_active' => true]);
        $this->actingAs($admin)->getJson('/workspace/attendance/employees')->assertExactJson(['employees' => $this->fixture()['employees']]);
        $this->putJson('/users/'.$worker->id, ['attendance_employee_id' => '00000001'])->assertRedirect();
        $this->assertSame('00000001', $worker->fresh()->attendance_employee_id);
        $other = User::factory()->create(['is_active' => true]);
        $this->putJson('/users/'.$other->id, ['attendance_employee_id' => '00000001'])->assertUnprocessable();
        $this->putJson('/users/'.$worker->id, ['attendance_employee_id' => 'unknown'])->assertUnprocessable();
        $this->putJson('/users/'.$worker->id, ['attendance_employee_id' => 1])->assertUnprocessable();
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response([], 503)]);
        $this->putJson('/users/'.$worker->id, ['attendance_employee_id' => '1'])->assertUnprocessable();
        $this->assertSame('00000001', $worker->fresh()->attendance_employee_id);
        $this->putJson('/users/'.$worker->id, ['attendance_employee_id' => null])->assertRedirect();
        $this->assertNull($worker->fresh()->attendance_employee_id);
        // Even staff with edit-users permission must not manage attendance links.
        $permission = \App\Models\Permission::firstOrCreate(['slug' => 'edit-users'], ['name' => 'Edit users', 'group' => 'users']);
        $worker->permissions()->attach($permission);
        $this->actingAs($worker)->putJson('/users/'.$other->id, ['attendance_employee_id' => '1'])->assertForbidden();
    }

    public function test_approval_links_selected_attendance_without_automatic_matches_or_permission_changes(): void
    {
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response($this->fixture())]);
        $admin = $this->admin();
        $clientRole = Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client']);
        $staffRole = Role::firstOrCreate(['slug' => 'designer'], ['name' => 'Designer']);
        $pending = User::factory()->create(['name' => 'Worker', 'is_active' => false]);
        $pending->signup_pending = true;
        $pending->save();
        $pending->roles()->attach($clientRole);
        $this->assertNull($pending->fresh()->attendance_employee_id);

        $this->actingAs($admin)->putJson('/users/'.$pending->id, [
            'is_active' => true, 'roles' => [$staffRole->id], 'attendance_employee_id' => '00000001',
        ])->assertRedirect();
        $pending = $pending->fresh();
        $this->assertTrue($pending->is_active);
        $this->assertFalse((bool) $pending->signup_pending);
        $this->assertSame('00000001', $pending->attendance_employee_id);
        $this->assertTrue($pending->hasPermission('workspace-attendance'));

        $other = User::factory()->create(['is_active' => false]);
        $other->signup_pending = true;
        $other->save();
        $this->putJson('/users/'.$other->id, [
            'is_active' => true, 'roles' => [$staffRole->id], 'attendance_employee_id' => '00000001',
        ])->assertUnprocessable()->assertJsonValidationErrors('attendance_employee_id');
        $this->assertFalse($other->fresh()->is_active);
        $this->assertTrue((bool) $other->fresh()->signup_pending);
        $this->assertSame('00000001', $pending->fresh()->attendance_employee_id);

        $this->putJson('/users/'.$other->id, [
            'is_active' => true, 'roles' => [$staffRole->id], 'attendance_employee_id' => 'missing',
        ])->assertUnprocessable()->assertJsonValidationErrors('attendance_employee_id');
        $this->assertFalse($other->fresh()->is_active);
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake(['atten.mtrsoft.work/*' => Http::response([], 503)]);
        $this->putJson('/users/'.$other->id, [
            'is_active' => true, 'roles' => [$staffRole->id], 'attendance_employee_id' => '1',
        ])->assertUnprocessable()->assertJsonValidationErrors('attendance_employee_id');
        $this->assertFalse($other->fresh()->is_active);
    }
}
