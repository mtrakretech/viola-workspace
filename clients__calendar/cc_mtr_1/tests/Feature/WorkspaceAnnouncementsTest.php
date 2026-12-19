<?php

namespace Tests\Feature;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\Role;
use App\Models\User;
use App\Services\WorkspaceWebPush;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Minishlink\WebPush\VAPID;
use Tests\TestCase;

class WorkspaceAnnouncementsTest extends TestCase
{
    use RefreshDatabase;

    public function test_inbox_identifies_reminders_from_custom_title_template(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        \App\Models\Setting::set('reminder_notification_title', 'Reminder for {client} at {time}');
        foreach (['Reminder for Viola at 10:00', 'Team announcement'] as $title) {
            $id = DB::table('workspace_announcements')->insertGetId([
                'created_by' => $user->id, 'title' => $title, 'body' => 'Message',
                'audience' => 'task-update', 'sound' => 'chime', 'recipient_count' => 1,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('workspace_announcement_recipients')->insert([
                'announcement_id' => $id, 'user_id' => $user->id,
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
        $this->actingAs($user)->getJson('/workspace/notifications/inbox')->assertOk()
            ->assertJsonPath('items.0.is_reminder', false)
            ->assertJsonPath('items.1.is_reminder', true);
    }

    private function device(string $id): array
    {
        return [
            'endpoint' => "https://fcm.googleapis.com/fcm/send/{$id}",
            'keys' => ['p256dh' => VAPID::createVapidKeys()['publicKey'], 'auth' => rtrim(strtr(base64_encode(random_bytes(16)), '+/', '-_'), '=')],
        ];
    }

    public function test_campaign_is_private_idempotent_and_queues_each_device_in_the_audience(): void
    {
        $this->artisan('workspace:push-setup', ['subject' => 'https://example.com'])->assertSuccessful();
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super admin']));
        $client = User::factory()->create(['is_active' => true]);
        $client->roles()->attach(Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client']));
        $staff = User::factory()->create(['is_active' => true]);
        $inactive = User::factory()->create(['is_active' => false]);
        $this->actingAs($client)->postJson('/workspace/notifications/push/subscribe', $this->device('client-phone'))->assertOk();
        $this->postJson('/workspace/notifications/push/subscribe', $this->device('client-desktop'))->assertOk();
        $this->actingAs($staff)->postJson('/workspace/notifications/push/subscribe', $this->device('staff-phone'))->assertOk();

        $data = ['title' => 'Client update', 'message' => 'A new announcement', 'audience' => 'clients', 'sound' => 'bell', 'requestId' => (string) Str::uuid()];
        $this->postJson('/workspace/notifications/send', $data)->assertForbidden();
        $this->actingAs($admin)->postJson('/workspace/notifications/send', array_replace($data, ['sound' => 'unknown']))->assertUnprocessable()->assertJsonValidationErrors('sound');
        $id = $this->postJson('/workspace/notifications/send', $data)
            ->assertOk()->assertJsonPath('recipientCount', 1)->assertJsonPath('queuedDevices', 2)->json('id');
        $this->getJson('/workspace/notifications/campaigns')->assertOk()->assertJsonPath('items.0.sound', 'bell');
        $this->postJson('/workspace/notifications/send', $data)->assertOk()->assertJsonPath('id', $id);
        $this->assertDatabaseCount('workspace_announcements', 1);
        $this->assertDatabaseCount('jobs', 2);
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['user_id' => $inactive->id]);
        $this->actingAs($staff)->getJson('/workspace/notifications/inbox')->assertOk()->assertJsonPath('items', []);
        $this->postJson('/workspace/notifications/read', ['id' => $id])->assertOk();
        $this->actingAs($client)->getJson('/workspace/notifications/inbox')->assertJsonPath('unreadCount', 1)->assertJsonPath('items.0.id', $id)->assertJsonPath('items.0.sound', 'bell');
        $version = $this->getJson('/workspace/notifications/inbox')->json('version');
        $this->getJson('/workspace/notifications/inbox?version='.$version)->assertOk()->assertExactJson(['unchanged' => true]);
        $this->postJson('/workspace/notifications/read', ['id' => $id])->assertOk();
        $this->getJson('/workspace/notifications/inbox?version='.$version)->assertJsonPath('unreadCount', 0)->assertJsonCount(1, 'items');
    }

    public function test_device_ownership_validation_encrypted_delivery_and_expiration(): void
    {
        $this->artisan('workspace:push-setup', ['subject' => 'https://example.com'])->assertSuccessful();
        $user = User::factory()->create();
        $other = User::factory()->create();
        $data = $this->device('phone');
        $route = '/workspace/notifications/push/';
        $this->actingAs($user)->postJson($route.'subscribe', array_replace($data, ['endpoint' => 'https://fcm.googleapis.com.example.com/send']))->assertUnprocessable();
        $this->postJson($route.'subscribe', $data)->assertOk();
        $this->actingAs($other)->postJson($route.'subscribe', $data)->assertConflict();
        $this->postJson($route.'test', $data)->assertNotFound();
        $this->actingAs($user)->postJson($route.'test', $data)->assertAccepted();
        $this->assertDatabaseCount('jobs', 1);
        $device = DB::table('workspace_push_subscriptions')->first();
        $this->assertStringNotContainsString($data['endpoint'], $device->subscription);

        $history = [];
        $handler = HandlerStack::create(new MockHandler([new Response(201), new Response(410)]));
        $handler->push(Middleware::history($history));
        $push = new WorkspaceWebPush(new Client(['handler' => $handler]));
        $job = new DeliverWorkspaceWebPush($device->id, $user->id);
        $job->handle($push);
        $this->assertSame($data['endpoint'], (string) $history[0]['request']->getUri());
        $this->assertSame('aes128gcm', $history[0]['request']->getHeaderLine('Content-Encoding'));
        $this->assertStringStartsWith('vapid ', $history[0]['request']->getHeaderLine('Authorization'));
        $this->assertStringNotContainsString('Device alerts are working', (string) $history[0]['request']->getBody());
        $job->handle($push);
        $this->assertDatabaseCount('workspace_push_subscriptions', 0);
        $this->postJson($route.'subscribe', $data)->assertOk();
        $this->postJson('/workspace/logout', ['pushEndpoint' => $data['endpoint']])->assertOk();
        $this->assertDatabaseCount('workspace_push_subscriptions', 0);
    }
}
