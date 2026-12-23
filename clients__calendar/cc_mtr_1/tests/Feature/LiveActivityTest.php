<?php

namespace Tests\Feature;

use App\Models\{Client, Role, Setting, User};
use App\Services\WorkspaceApnsPush;
use App\Support\LiveActivities;
use Carbon\Carbon;
use GuzzleHttp\Psr7\{Request, Response};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Crypt, DB, Storage};
use Minishlink\WebPush\MessageSentReport;
use Tests\TestCase;

class LiveActivityTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<int, array{token: string, aps: array, bytes: int}> */
    private array $sent = [];
    private array $answer = [200, 'OK'];

    protected function setUp(): void
    {
        parent::setUp();
        config(['queue.connections.workspace-push.driver' => 'sync']);
        $this->mock(WorkspaceApnsPush::class)->shouldReceive('liveActivity')->andReturnUsing(function (string $token, string $body) {
            $this->sent[] = ['token' => $token, 'aps' => json_decode($body, true)['aps'], 'bytes' => strlen($body)];
            [$status, $reason] = $this->answer;
            return new MessageSentReport(new Request('POST', 'https://api.push.apple.com'), new Response($status), $status === 200, $reason);
        });
        $this->at('09:00');
    }

    private function at(string $time, string $day = '2026-12-15'): void
    {
        $this->travelTo(Carbon::parse("$day $time", 'Asia/Baghdad'));
    }

    private function run10s(): array
    {
        $this->sent = [];
        $this->artisan('workspace:task-reminders')->assertSuccessful();
        return $this->sent;
    }

    private function staff(string $role = 'staff-test'): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => $role]));
        return $user;
    }

    private function phone(User $user, string $letter): string
    {
        $token = str_repeat($letter, 128);
        DB::table('live_activity_devices')->insert(['user_id' => $user->id, 'token_hash' => hash('sha256', $token), 'token' => Crypt::encryptString($token)]);
        return $token;
    }

    private function remind(User $user, string $at, array $more = []): int
    {
        return DB::table('calendar_reminders')->insertGetId($more + ['created_by' => $user->id, 'user_id' => $user->id, 'subject_name' => 'Zak Music', 'note' => 'Send the video', 'remind_at' => Carbon::parse($at, 'Asia/Baghdad'), 'created_at' => now(), 'updated_at' => now()]);
    }

    /** The phone answers a start with the token for updates. */
    private function answers(array $start, string $token): void
    {
        $this->postJson('/workspace/live-activities/ticket', ['ticket' => $start['aps']['attributes']['ticket'], 'token' => $token])->assertOk();
    }

    public function test_only_assigned_people_get_it_two_hours_before_and_only_once(): void
    {
        $admin = $this->staff('super-admin');
        [$staff, $other, $client] = [$this->staff(), $this->staff(), $this->staff('client')];
        $phone = $this->phone($staff, 'a');
        foreach (['b' => $admin, 'c' => $other, 'd' => $client] as $letter => $user) $this->phone($user, $letter);
        $id = $this->remind($staff, '2026-12-15 11:30', ['created_by' => $admin->id]);
        $this->remind($client, '2026-12-15 10:00');

        $this->assertSame([], $this->run10s());
        $this->at('09:30');
        $sent = $this->run10s();
        $this->assertSame([$phone], array_column($sent, 'token'));
        $aps = $sent[0]['aps'];
        $due = Carbon::parse('2026-12-15 11:30', 'Asia/Baghdad')->timestamp;
        $this->assertSame(['start', 'ViolaReminderAttributes', 1, $due], [$aps['event'], $aps['attributes-type'], $aps['input-push-token'], $aps['stale-date']]);
        $this->assertSame(['ticket', 'reminder', 'logo'], array_keys($aps['attributes']));
        $this->assertSame('r'.$id, $aps['attributes']['reminder']);
        $this->assertSame(['name' => 'Zak Music', 'note' => 'Send the video', 'due' => $due, 'by' => explode(' ', $admin->name)[0], 'others' => 0, 'late' => false], $aps['content-state']);
        $this->assertArrayNotHasKey('sound', $aps['alert']);
        $this->assertSame([], $this->run10s());
    }

    public function test_change_overdue_and_done_reach_the_phone(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $id = $this->remind($staff, '2026-12-15 10:00');
        $start = $this->run10s()[0];
        DB::table('calendar_reminders')->where('id', $id)->update(['note' => 'Send both videos', 'remind_at' => '2026-12-15 10:30:00']);
        $this->assertSame([], $this->run10s(), 'Nothing can be sent before the phone answered');
        $update = str_repeat('e', 160);
        $this->answers($start, $update);
        $sent = $this->run10s();
        $this->assertCount(1, $sent);
        $this->assertSame([$update, 'update', 'Send both videos'], [$sent[0]['token'], $sent[0]['aps']['event'], $sent[0]['aps']['content-state']['note']]);
        $this->assertSame(Carbon::parse('2026-12-15 10:30', 'Asia/Baghdad')->timestamp, $sent[0]['aps']['stale-date']);

        $this->at('10:30:05');
        $sent = $this->run10s();
        $this->assertTrue($sent[0]['aps']['content-state']['late']);
        $this->assertArrayNotHasKey('stale-date', $sent[0]['aps']);
        $this->assertSame([], $this->run10s());

        $this->actingAs($staff)->postJson("/workspace/reminders/$id/done")->assertOk();
        $sent = $this->run10s();
        $this->assertSame([$update, 'end'], [$sent[0]['token'], $sent[0]['aps']['event']]);
        $this->assertLessThan(now()->timestamp, $sent[0]['aps']['dismissal-date']);
        $this->assertSame([], $this->run10s());
    }

    public function test_reassigned_reminder_moves_to_the_other_person(): void
    {
        [$first, $second] = [$this->staff(), $this->staff()];
        $this->phone($first, 'a');
        $phone = $this->phone($second, 'b');
        $id = $this->remind($first, '2026-12-15 10:00');
        $this->answers($this->run10s()[0], str_repeat('e', 64));
        DB::table('calendar_reminders')->where('id', $id)->update(['user_id' => $second->id]);
        $sent = $this->run10s();
        $this->assertSame([['end', str_repeat('e', 64)], ['start', $phone]], array_map(fn ($one) => [$one['aps']['event'], $one['token']], $sent));
    }

    public function test_deleted_before_the_phone_answered_ends_when_it_answers(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $id = $this->remind($staff, '2026-12-15 10:00');
        $start = $this->run10s()[0];
        $this->actingAs($staff)->deleteJson("/calendar/reminders/$id");
        $this->assertSame([], $this->run10s());
        $this->answers($start, str_repeat('e', 64));
        $this->assertSame('end', $this->run10s()[0]['aps']['event']);
    }

    public function test_overdue_leaves_after_four_hours_and_does_not_return_unless_moved(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $id = $this->remind($staff, '2026-12-15 10:00');
        $this->answers($this->run10s()[0], str_repeat('e', 64));
        $this->at('10:01'); $this->run10s();
        $this->at('14:00:01');
        $this->assertSame('end', $this->run10s()[0]['aps']['event']);
        $this->assertSame([], $this->run10s());
        DB::table('calendar_reminders')->where('id', $id)->update(['remind_at' => '2026-12-15 15:00:00']);
        $this->assertSame('start', $this->run10s()[0]['aps']['event']);
    }

    public function test_closed_on_the_phone_stays_closed_and_a_removed_app_is_forgotten(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $id = $this->remind($staff, '2026-12-15 10:00');
        $this->answers($this->run10s()[0], str_repeat('e', 64));
        $this->answer = [410, 'Unregistered'];
        DB::table('calendar_reminders')->where('id', $id)->update(['note' => 'Changed']);
        $this->assertCount(1, $this->run10s());
        $this->assertSame([], $this->run10s());
        $this->assertDatabaseCount('live_activity_devices', 1);
        $this->remind($staff, '2026-12-15 10:10');
        $this->assertSame('start', $this->run10s()[0]['aps']['event']);
        $this->assertDatabaseCount('live_activity_devices', 0);
    }

    public function test_nothing_starts_on_friday_or_when_reminder_push_is_off_or_the_client_is_inactive(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $client = Client::create(['name' => 'Quiet client', 'is_active' => false]);
        $this->remind($staff, '2026-12-15 10:00', ['client_id' => $client->id, 'subject_name' => null]);
        $this->assertSame([], $this->run10s());
        Setting::set('reminder_notification_push', '0');
        $this->remind($staff, '2026-12-15 10:00');
        $this->assertSame([], $this->run10s());
        Setting::set('reminder_notification_push', '1');
        $this->at('09:00', '2026-12-18');
        $this->remind($staff, '2026-12-18 10:00');
        $this->assertSame([], $this->run10s());
    }

    public function test_message_fits_apples_limit_with_logo_and_long_kurdish_text(): void
    {
        Storage::fake('public');
        $image = imagecreatetruecolor(400, 400);
        for ($i = 0; $i < 3000; $i++) imagefilledellipse($image, random_int(0, 400), random_int(0, 400), 30, 30, random_int(0, 0xFFFFFF));
        ob_start(); imagepng($image); Storage::disk('public')->put('clients/busy.png', ob_get_clean());
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $client = Client::create(['name' => str_repeat('کۆمپانیای ڤیۆلا ', 10), 'is_active' => true, 'main_logo_path' => 'clients/busy.png']);
        $this->remind($staff, '2026-12-15 10:00', ['client_id' => $client->id, 'subject_name' => null, 'note' => str_repeat('ڤیدیۆکە بنێرە بۆ کڕیار ', 40)]);
        $sent = $this->run10s()[0];
        $this->assertLessThanOrEqual(4096, $sent['bytes']);
        $this->assertNotSame('', $sent['aps']['attributes']['logo']);
        $this->assertNotFalse(imagecreatefromstring(base64_decode($sent['aps']['attributes']['logo'])));
    }

    public function test_task_reminder_shows_times_up_for_a_quarter_of_an_hour(): void
    {
        $admin = $this->staff('super-admin');
        $this->phone($admin, 'a');
        $client = Client::create(['name' => 'Glore', 'is_active' => true]);
        $task = \App\Models\Task::forceCreate(['client_id' => $client->id, 'user_id' => $admin->id, 'scheduled_date' => '2026-12-15', 'notes' => 'Edit reel', 'created_by' => $admin->id, 'work_type_id' => \App\Models\WorkType::query()->value('id') ?? \App\Models\WorkType::forceCreate(['name' => 'Reel', 'slug' => 'reel', 'color' => '#ffffff'])->id]);
        DB::table('task_reminders')->insert(['user_id' => $admin->id, 'task_id' => $task->id, 'remind_at' => '2026-12-15 10:00:00', 'created_at' => now(), 'updated_at' => now()]);
        $start = $this->run10s()[0];
        $this->assertSame(['Glore', 'Edit reel'], [$start['aps']['content-state']['name'], $start['aps']['content-state']['note']]);
        $this->answers($start, str_repeat('e', 64));
        $this->at('10:00:05');
        $end = $this->run10s()[0]['aps'];
        $this->assertSame('end', $end['event']);
        $this->assertTrue($end['content-state']['late']);
    }

    public function test_the_app_registers_its_phone_and_signing_out_clears_it(): void
    {
        [$first, $second] = [$this->staff(), $this->staff()];
        $token = str_repeat('A', 128);
        $this->postJson('/workspace/live-activities/device', ['token' => $token])->assertUnauthorized();
        $this->actingAs($first)->postJson('/workspace/live-activities/device', ['token' => 'no'])->assertUnprocessable();
        $this->actingAs($first)->postJson('/workspace/live-activities/device', ['token' => $token])->assertOk()->assertExactJson(['keep' => []]);
        $id = $this->remind($first, '2026-12-15 10:00');
        $start = $this->run10s()[0];
        $this->assertSame(strtolower($token), $start['token']);
        $row = explode('.', $start['aps']['attributes']['ticket'])[0];
        $this->actingAs($first)->postJson('/workspace/live-activities/device', ['token' => $token])->assertExactJson(['keep' => [$row]]);
        $this->answers($start, str_repeat('e', 64));

        // A new token on the same phone replaces the old one and does not show the reminder twice.
        $this->actingAs($first)->postJson('/workspace/live-activities/device', ['token' => str_repeat('b', 128)])->assertExactJson(['keep' => [$row]]);
        $this->assertDatabaseCount('live_activity_devices', 1);
        $this->assertSame([], $this->run10s());

        // Another person signs in on this phone.
        $this->flushSession();
        $this->actingAs($second)->postJson('/workspace/live-activities/device', ['token' => str_repeat('b', 128)])->assertExactJson(['keep' => []]);
        $this->assertSame(['end'], array_map(fn ($one) => $one['aps']['event'], $this->run10s()));
        $this->actingAs($second)->postJson('/workspace/logout')->assertOk();
        $this->assertDatabaseCount('live_activity_devices', 0);
        $this->assertSame([], $this->run10s());
    }

    public function test_a_false_ticket_is_refused(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $this->remind($staff, '2026-12-15 10:00');
        $ticket = $this->run10s()[0]['aps']['attributes']['ticket'];
        $this->postJson('/workspace/live-activities/ticket', ['ticket' => ((int) $ticket + 1).strstr($ticket, '.'), 'token' => str_repeat('e', 64)])->assertNotFound();
        $this->postJson('/workspace/live-activities/ticket', ['ticket' => $ticket, 'token' => str_repeat('e', 64)])->assertOk();
    }
}
