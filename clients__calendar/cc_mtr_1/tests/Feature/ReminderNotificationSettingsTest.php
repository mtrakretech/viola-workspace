<?php
namespace Tests\Feature;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class ReminderNotificationSettingsTest extends TestCase {
 use RefreshDatabase;
 public function test_only_super_admin_can_configure_reminder_delivery(): void {
  $staff = User::factory()->create(['is_active' => true]);
  $url = '/workspace/notifications/reminder-settings';
  $this->actingAs($staff)->getJson($url)->assertForbidden();
  $payload = ['title' => 'Scheduled work', 'message' => '{employee}: {note} at {time}', 'sound' => 'ping', 'push' => false];
  $this->postJson($url, $payload)->assertForbidden();
  $admin = User::factory()->create(['is_active' => true]);
  $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
  $this->actingAs($admin)->postJson($url, $payload)->assertOk()->assertJson($payload);
  $this->getJson($url)->assertOk()->assertJson($payload);
  $this->postJson($url, [...$payload, 'sound' => 'invalid'])->assertUnprocessable();
 }
}
