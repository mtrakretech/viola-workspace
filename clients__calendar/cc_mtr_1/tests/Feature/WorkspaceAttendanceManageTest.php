<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WorkspaceAttendanceManageTest extends TestCase
{
    use RefreshDatabase;

    public function test_management_permissions_are_enforced_before_upstream_calls(): void
    {
        config(['services.attendance.management_token' => str_repeat('a', 64)]);
        Http::fake(['atten.mtrsoft.work/*' => Http::response(['saved' => true])]);
        $member = User::factory()->create(['is_active' => true]);
        $url = '/workspace/attendance/manage';

        $this->actingAs($member)->getJson($url)->assertForbidden();
        $this->postJson($url.'/correction', ['reason' => 'Example'])->assertForbidden();
        Http::assertNothingSent();

        $member->roles()->attach(Role::firstOrCreate(['slug' => 'manager'], ['name' => 'Manager']));
        $this->actingAs($member->fresh())->getJson($url.'?date=2026-12-12')->assertOk();
        $this->postJson($url.'/correction', ['reason' => 'Example'])->assertOk();
        $this->postJson($url.'/import')->assertForbidden();
        $this->postJson($url.'/sync')->assertForbidden();

        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->actingAs($admin)->postJson($url.'/sync')->assertOk();
        Http::assertSentCount(3);
    }
}
