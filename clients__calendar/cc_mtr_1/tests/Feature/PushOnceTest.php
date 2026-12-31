<?php

namespace Tests\Feature;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\User;
use App\Services\WorkspaceWebPush;
use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Minishlink\WebPush\MessageSentReport;
use Tests\TestCase;

class PushOnceTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    /** @var list<int> the addresses that got something */
    public array $rang = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-31 12:00:00'); // a Thursday
        $this->user = User::factory()->create(['is_active' => true]);
    }

    private function device(string $host, string $key, string $renewed, ?string $source = null, bool $works = true): int
    {
        $token = str_repeat(dechex(random_int(0, 15)), 40).bin2hex(random_bytes(40));
        $id = DB::table('workspace_push_subscriptions')->insertGetId([
            'user_id' => $this->user->id, 'endpoint_hash' => hash('sha256', $token),
            'subscription' => Crypt::encryptString(json_encode(array_filter(['endpoint' => "https://$host/$token", 'keys' => ['p256dh' => $key, 'auth' => 'a'], 'source' => $source]))),
            'created_at' => $renewed, 'updated_at' => $renewed,
        ]);
        if ($works) DB::table('workspace_push_deliveries')->insert(['device_id' => $id, 'platform' => 'apple', 'status' => 'accepted', 'http_status' => 200, 'duration_ms' => 1, 'created_at' => now()]);
        return $id;
    }

    private function notice(string $url = '/?story=1', string $audience = 'story', string $body = 'Same words', ?int $by = null): int
    {
        $id = DB::table('workspace_announcements')->insertGetId(['created_by' => $by ?? $this->user->id, 'title' => 'Title', 'body' => $body, 'action_url' => $url,
            'audience' => $audience, 'sound' => 'chime', 'recipient_count' => 1, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('workspace_announcement_recipients')->insert(['announcement_id' => $id, 'user_id' => $this->user->id, 'created_at' => now(), 'updated_at' => now()]);
        return $id;
    }

    /** @return list<int> */
    private function send(?int $notice): array
    {
        $this->rang = [];
        $push = new class($this) extends WorkspaceWebPush {
            public function __construct(private PushOnceTest $test) {}
            public function send(object $device, array $payload): MessageSentReport
            {
                $this->test->rang[] = (int) $device->id;
                return new MessageSentReport(new Request('POST', 'https://example.com'), new Response(200), true, 'OK');
            }
        };
        foreach (DB::table('workspace_push_subscriptions')->orderBy('id')->pluck('id') as $id) (new DeliverWorkspaceWebPush($id, $this->user->id, $notice))->handle($push);
        return $this->rang;
    }

    public function test_the_app_before_the_native_one_waits_while_the_new_app_receives(): void
    {
        $old = $this->device('apns.violakrd.app', 'one', '2026-12-07 02:12:00');
        $computer = $this->device('fcm.googleapis.com', 'pc', '2026-12-01 10:00:00');
        $this->assertSame([$old, $computer], $this->send($this->notice()));
        $new = $this->device('apns.violakrd.app', 'two', '2026-12-30 22:36:00');
        $second = $this->device('apns.violakrd.app', 'three', '2026-12-30 23:00:00', 'native');
        $this->assertSame([$computer, $new, $second], $this->send($this->notice('/?story=2', body: 'Other')));
        $this->assertDatabaseCount('workspace_push_subscriptions', 4);
    }

    public function test_an_address_that_never_worked_silences_nobody(): void
    {
        $old = $this->device('apns.violakrd.app', 'one', '2026-12-07 02:12:00');
        $dead = $this->device('apns.violakrd.app', 'two', '2026-12-30 22:36:00', 'native', works: false);
        $this->assertSame([$old, $dead], $this->send($this->notice()));
    }

    public function test_the_same_installation_rings_at_its_newest_address_only(): void
    {
        $this->device('apns.violakrd.app', 'same', '2026-12-30 10:00:00', 'native');
        $newest = $this->device('apns.violakrd.app', 'same', '2026-12-31 10:00:00', 'native');
        $this->assertSame([$newest], $this->send($this->notice()));
    }

    public function test_the_phones_browser_waits_for_the_app_of_the_same_kind_of_phone(): void
    {
        $browser = $this->device('fcm.googleapis.com', 'web', '2026-12-30 10:00:00', 'android-browser');
        $iphone = $this->device('apns.violakrd.app', 'i', '2026-12-30 11:00:00', 'native');
        $this->assertSame([$browser, $iphone], $this->send($this->notice()));
        $android = $this->device('fcm.violakrd.app', 'a', '2026-12-30 12:00:00', 'native');
        $this->assertSame([$iphone, $android], $this->send($this->notice('/?story=2', body: 'Other')));
    }

    public function test_the_same_words_in_a_row_ring_once_and_stay_in_the_inbox(): void
    {
        $phone = $this->device('apns.violakrd.app', 'one', '2026-12-30 22:36:00', 'native');
        $first = $this->notice('/calendar#task-1', 'work-posted');
        $this->travel(8)->seconds();
        $second = $this->notice('/calendar#task-2', 'work-posted');
        $this->assertSame([$phone], $this->send($first));
        $this->assertSame([], $this->send($second));
        $this->assertSame([$phone], $this->send($this->notice('/calendar#task-3', 'work-posted', 'Another client')));
        $this->assertSame([$phone], $this->send($this->notice('/calendar#task-4', 'work-posted', by: User::factory()->create()->id)));
        $this->travel(2)->minutes();
        $this->assertSame([$phone], $this->send($this->notice('/calendar#task-5', 'work-posted')));
        $this->actingAs($this->user)->getJson('/workspace/notifications/inbox')->assertJsonCount(5, 'items');
    }

    public function test_support_messages_and_the_test_alert_always_ring(): void
    {
        $phone = $this->device('apns.violakrd.app', 'one', '2026-12-30 22:36:00', 'native');
        $this->notice('/?support=1', 'task-update');
        $this->assertSame([$phone], $this->send($this->notice('/?support=2', 'task-update')));
        $this->assertSame([$phone], $this->send(null));
    }

    public function test_registering_remembers_what_kind_of_app_asked(): void
    {
        $this->artisan('workspace:push-setup', ['subject' => 'https://example.com'])->assertSuccessful();
        foreach (['Mozilla/5.0 (iPhone) ViolaNative/2.0.0.206' => 'native', 'Mozilla/5.0 (iPhone) ViolaWorkspaceApp/1.0' => 'old-app', 'Mozilla/5.0 (Linux; Android 10; K) Chrome/158 Mobile' => 'android-browser', 'Mozilla/5.0 (Windows NT 10.0)' => null] as $agent => $source) {
            $data = ['endpoint' => 'https://apns.violakrd.app/'.bin2hex(random_bytes(32)), 'keys' => ['p256dh' => str_repeat('a', 87), 'auth' => str_repeat('b', 22)]];
            $this->actingAs($this->user)->withHeader('User-Agent', $agent)->postJson('/workspace/notifications/push/subscribe', $data)->assertOk();
            $saved = json_decode(Crypt::decryptString(DB::table('workspace_push_subscriptions')->latest('id')->value('subscription')), true);
            $this->assertSame($source, $saved['source'] ?? null);
        }
        // An older address learns it when its browser asks for the status.
        $this->withHeader('User-Agent', 'Mozilla/5.0 (Linux; Android 10; K) Chrome/158 Mobile')->postJson('/workspace/notifications/push/status', $data)->assertExactJson(['subscribed' => true]);
        $saved = json_decode(Crypt::decryptString(DB::table('workspace_push_subscriptions')->latest('id')->value('subscription')), true);
        $this->assertSame(['android-browser', $data['endpoint']], [$saved['source'], $saved['endpoint']]);
    }

    /** Apple's answer to one alert for this device. */
    private function refuse(int $device, string $reason): DeliverWorkspaceWebPush
    {
        $push = new class($reason) extends WorkspaceWebPush {
            public function __construct(private string $reason) {}
            public function send(object $device, array $payload): MessageSentReport
            {
                return new MessageSentReport(new Request('POST', 'https://example.com'), new Response(400), false, $this->reason);
            }
        };
        $job = (new DeliverWorkspaceWebPush($device, $this->user->id, $this->notice()))->withFakeQueueInteractions();
        $job->handle($push);
        return $job;
    }

    public function test_an_address_apple_does_not_know_and_that_never_worked_is_removed(): void
    {
        $test = $this->device('apns.violakrd.app', 'simulator', '2026-12-31 01:27:00', 'native', works: false);
        $phone = $this->device('apns.violakrd.app', 'phone', '2026-12-31 11:55:00', 'native');
        $this->refuse($test, 'BadDeviceToken')->assertNotFailed();
        $this->assertSame([$phone], DB::table('workspace_push_subscriptions')->pluck('id')->all());
        $this->assertDatabaseHas('workspace_push_deliveries', ['device_id' => $test, 'status' => 'rejected', 'http_status' => 400]);
        $copy = $this->device('apns.violakrd.app', 'test copy', '2026-12-31 02:06:00', 'native', works: false);
        $this->refuse($copy, 'DeviceTokenNotForTopic')->assertNotFailed();
        $this->assertDatabaseMissing('workspace_push_subscriptions', ['id' => $copy]);
    }

    public function test_a_phone_that_took_alerts_before_stays_and_the_failure_says_why(): void
    {
        $phone = $this->device('apns.violakrd.app', 'phone', '2026-12-31 11:55:00', 'native');
        $this->refuse($phone, 'BadDeviceToken')->assertFailedWith(new \RuntimeException('Workspace Web Push was rejected (400 BadDeviceToken).'));
        $this->assertDatabaseHas('workspace_push_subscriptions', ['id' => $phone]);
    }

    public function test_another_refusal_removes_no_address(): void
    {
        $phone = $this->device('apns.violakrd.app', 'phone', '2026-12-31 11:55:00', 'native', works: false);
        $this->refuse($phone, 'BadTopic')->assertFailed();
        $this->assertDatabaseHas('workspace_push_subscriptions', ['id' => $phone]);
    }
}
