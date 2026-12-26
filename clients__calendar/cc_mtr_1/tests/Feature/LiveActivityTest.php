<?php

namespace Tests\Feature;

use App\Models\{Client, Role, Setting, User};
use App\Services\WorkspaceApnsPush;
use App\Support\{ClientColors, LiveActivities};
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
    private array $woken = [];
    private array $answer = [200, 'OK'];

    protected function setUp(): void
    {
        parent::setUp();
        config(['queue.connections.workspace-push.driver' => 'sync']);
        $apple = $this->mock(WorkspaceApnsPush::class);
        $apple->shouldReceive('wake')->andReturnUsing(function (string $endpoint) {
            $this->woken[] = basename($endpoint);
            return new MessageSentReport(new Request('POST', 'https://api.push.apple.com'), new Response(200));
        });
        $apple->shouldReceive('liveActivity')->andReturnUsing(function (string $token, string $body) {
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

    public function test_assigned_people_get_every_reminder_of_the_day_from_the_morning_and_only_once(): void
    {
        $admin = $this->staff('super-admin');
        [$staff, $other, $client] = [$this->staff(), $this->staff(), $this->staff('client')];
        $phone = $this->phone($staff, 'a');
        foreach (['b' => $admin, 'c' => $other, 'd' => $client] as $letter => $user) $this->phone($user, $letter);
        $id = $this->remind($staff, '2026-12-15 21:30', ['created_by' => $admin->id]);
        $this->remind($staff, '2026-12-16 09:00');
        $this->remind($client, '2026-12-15 10:00');

        $this->at('06:59');
        $this->assertSame([], $this->run10s());
        $this->at('07:00');
        $sent = $this->run10s();
        $this->assertSame([$phone], array_column($sent, 'token'));
        $aps = $sent[0]['aps'];
        $due = Carbon::parse('2026-12-15 21:30', 'Asia/Baghdad')->timestamp;
        $this->assertSame(['start', 'ViolaReminderAttributes', 1, $due], [$aps['event'], $aps['attributes-type'], $aps['input-push-token'], $aps['stale-date']]);
        $this->assertSame(['ticket', 'reminder', 'logo', 'colors'], array_keys($aps['attributes']));
        $this->assertMatchesRegularExpression('/^[0-9A-F]{6}(,[0-9A-F]{6}){3}$/', $aps['attributes']['colors']);
        $this->assertSame('r'.$id, $aps['attributes']['reminder']);
        $this->assertSame(['name' => 'Zak Music', 'note' => 'Send the video', 'due' => $due, 'by' => explode(' ', $admin->name)[0], 'others' => 0, 'late' => false], $aps['content-state']);
        $this->assertArrayNotHasKey('sound', $aps['alert']);
        $this->assertSame([], $this->run10s());
    }

    public function test_an_early_reminder_comes_two_hours_before(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $this->remind($staff, '2026-12-15 06:00');
        $this->at('03:59');
        $this->assertSame([], $this->run10s());
        $this->at('04:00');
        $this->assertCount(1, $this->run10s());
    }

    public function test_a_card_is_replaced_before_ios_stops_it_but_not_when_apple_refused_it(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        [$kept, $closed] = [$this->remind($staff, '2026-12-15 20:00'), $this->remind($staff, '2026-12-15 21:00')];
        $this->at('07:00');
        foreach ($this->run10s() as $i => $start) $this->answers($start, str_repeat((string) $i, 64));
        DB::table('live_activities')->where('reminder', 'r'.$closed)->update(['closed' => true, 'ended_at' => now()]);
        $this->at('14:51');
        $this->assertSame(['end'], array_map(fn ($one) => $one['aps']['event'], $this->run10s()));
        $this->at('14:52:30');
        $sent = $this->run10s();
        $this->assertSame([['start', 'r'.$kept]], array_map(fn ($one) => [$one['aps']['event'], $one['aps']['attributes']['reminder']], $sent));
    }

    public function test_more_than_five_show_the_next_five_and_say_how_many_more(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $ids = array_map(fn ($hour) => $this->remind($staff, "2026-12-15 $hour:00"), range(10, 16));
        $sent = $this->run10s();
        $this->assertSame(array_map(fn ($id) => 'r'.$id, array_slice($ids, 0, 5)), array_map(fn ($one) => $one['aps']['attributes']['reminder'], $sent));
        $this->assertSame([2, null, null, null, null], array_map(fn ($one) => $one['aps']['content-state']['more'] ?? null, $sent));
        $scores = array_map(fn ($one) => $one['aps']['relevance-score'], $sent);
        $this->assertSame($scores, collect($scores)->sortDesc()->values()->all());
        foreach ($sent as $i => $start) $this->answers($start, str_repeat((string) $i, 64));
        DB::table('calendar_reminders')->where('id', $ids[0])->delete();
        $events = array_map(fn ($one) => $one['aps']['event'], $this->run10s());
        $this->assertSame(['end', 'update', 'start'], $events);
    }

    public function test_an_older_iphone_starts_them_itself_when_the_app_opens(): void
    {
        $staff = $this->staff();
        $this->actingAs($staff);
        $id = $this->remind($staff, '2026-12-15 18:00');
        $report = fn (array $shown) => $this->postJson('/workspace/live-activities/device', ['token' => str_repeat('a', 64), 'local' => true, 'shown' => $shown])->assertOk()->json();
        $first = $report([]);
        $this->assertSame(['r'.$id, 'Zak Music'], [$first['start'][0]['attributes']['reminder'], $first['start'][0]['state']['name']]);
        $this->assertCount(1, $first['keep']);
        $this->assertSame([], $this->run10s(), 'Apple does not allow a start by push there');
        $again = $report([]);
        $this->assertCount(1, $again['start'], 'It never appeared: try again');
        $number = $again['keep'][0];
        $this->assertSame([], $report([$number])['start']);
        $this->answers(['aps' => ['attributes' => $again['start'][0]['attributes']]], str_repeat('e', 64));
        DB::table('calendar_reminders')->where('id', $id)->update(['note' => 'Changed']);
        $this->assertSame([['update', str_repeat('e', 64)]], array_map(fn ($one) => [$one['aps']['event'], $one['token']], $this->run10s()));
        $this->assertCount(1, $report([])['start'], 'Swiped away: it comes back');
        DB::table('calendar_reminders')->where('id', $id)->update(['remind_at' => '2026-12-15 19:00:00']);
        $this->assertCount(1, $report([])['start']);
        $this->at('09:00', '2026-12-18');
        $this->remind($staff, '2026-12-18 10:00');
        $this->assertCount(1, $report([])['start']);
    }

    public function test_client_colors_can_always_be_read(): void
    {
        foreach ([['#28ABE0', '#EDD638'], ['#003122', '#E1A378'], ['#FFFFFF', '#FFD22E'], ['#000000', '#FFD22E'], ['#5FACA4', '#000000'], ['#808080', '#7F7F7F'], ['#DF1111', '#E4E1D8'], ['#0F3F35', '#FFD22E'], ['bad', '']] as [$main, $accent]) {
            $colors = ClientColors::for(new Client(['name' => 'Test', 'print_primary_color' => $main, 'print_accent_color' => $accent]));
            [$from, $to, $ink] = array_map(ClientColors::rgb(...), [$colors['from'], $colors['to'], $colors['ink']]);
            foreach ([0, 0.25, 0.5, 0.75, 1] as $part) $this->assertGreaterThanOrEqual(4.3, ClientColors::contrast(ClientColors::mix($from, $to, $part), $ink), "$main $accent at $part");
            $this->assertGreaterThanOrEqual(7, ClientColors::contrast(ClientColors::rgb($colors['accent']), [0, 0, 0]));
            $this->assertNotSame($colors['from'], $colors['to']);
        }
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

    public function test_overdue_stays_until_the_day_ends(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $id = $this->remind($staff, '2026-12-15 17:00');
        $this->answers($this->run10s()[0], str_repeat('e', 64));
        $this->at('16:51'); $this->run10s(); $this->at('16:53');
        $this->answers(collect($this->run10s())->firstWhere('aps.event', 'start') ?? $this->fail('Not replaced'), str_repeat('e', 64));
        $this->at('17:01'); $this->run10s();
        $this->at('23:59');
        $this->assertSame(['update'], array_map(fn ($one) => $one['aps']['event'], $this->run10s()), 'Only asks whether it is still there');
        $this->at('00:00:05', '2026-12-16');
        $this->assertSame(['end'], array_map(fn ($one) => $one['aps']['event'], $this->run10s()));
        $this->assertSame([], $this->run10s());
        $this->assertDatabaseHas('calendar_reminders', ['id' => $id]);
    }

    public function test_a_swiped_card_comes_back(): void
    {
        $staff = $this->staff();
        $token = $this->phone($staff, 'a');
        $id = $this->remind($staff, '2026-12-15 12:00');
        $this->answers($this->run10s()[0], str_repeat('e', 64));
        $this->at('09:05');
        $this->assertSame([], $this->run10s());
        $this->answer = [410, 'Unregistered'];
        $this->at('09:11');
        $this->assertSame(['update'], array_map(fn ($one) => $one['aps']['event'], $this->run10s()), 'Asks whether it is still there');
        $this->answer = [200, 'OK'];
        $this->at('09:13');
        $start = $this->run10s();
        $this->assertSame([['start', 'r'.$id]], array_map(fn ($one) => [$one['aps']['event'], $one['aps']['attributes']['reminder']], $start));
        // Newer apps say what they show when they are opened: back at once.
        $this->answers($start[0], str_repeat('f', 64));
        $this->at('09:16');
        $open = fn (array $more) => $this->actingAs($staff)->postJson('/workspace/live-activities/device', ['token' => $token] + $more)->assertOk()->json();
        $this->assertArrayNotHasKey('start', array_filter($open([])));
        $this->assertCount(1, $open(['shown' => []])['start']);
        $this->assertSame([], $open(['shown' => []])['start'], 'It may still be on its way');
    }

    public function test_a_removed_app_is_forgotten(): void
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
        $this->at('09:02');
        $this->assertSame('start', $this->run10s()[0]['aps']['event']);
        $this->assertDatabaseCount('live_activity_devices', 0);
    }

    public function test_friday_starts_assigned_reminders_but_respects_push_settings_and_inactive_clients(): void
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
        $this->assertSame(['start'], array_column(array_column($this->run10s(), 'aps'), 'event'));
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

    public function test_a_new_token_after_a_new_sign_in_is_still_the_same_phone(): void
    {
        $staff = $this->staff();
        $this->remind($staff, '2026-12-15 10:00');
        $this->actingAs($staff)->postJson('/workspace/live-activities/device', ['token' => str_repeat('a', 128), 'before' => ''])->assertOk();
        $this->assertCount(1, $this->run10s());
        $this->flushSession();
        $this->actingAs($staff)->postJson('/workspace/live-activities/device', ['token' => str_repeat('b', 128), 'before' => str_repeat('a', 128)])->assertOk()->assertJsonCount(1, 'keep');
        $this->assertDatabaseCount('live_activity_devices', 1);
        $this->assertSame([], $this->run10s());
    }

    public function test_a_phone_that_does_not_answer_is_woken_now_and_then(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        foreach (['https://apns.violakrd.app/'.str_repeat('f', 64), 'https://fcm.googleapis.com/fcm/send/x'] as $i => $endpoint) {
            DB::table('workspace_push_subscriptions')->insert(['user_id' => $staff->id, 'endpoint_hash' => hash('sha256', $endpoint), 'subscription' => Crypt::encryptString(json_encode(['endpoint' => $endpoint]))]);
        }
        $this->remind($staff, '2026-12-15 20:00');
        $start = $this->run10s()[0];
        $this->assertSame([], $this->woken);
        $this->at('09:01'); $this->run10s(); $this->run10s();
        $this->assertSame([str_repeat('f', 64)], $this->woken);
        $this->at('09:22'); $this->run10s();
        $this->assertCount(2, $this->woken);
        $this->answers($start, str_repeat('e', 64));
        $this->at('10:00'); $this->run10s();
        $this->assertCount(2, $this->woken);
    }

    public function test_the_main_print_colour_leads_even_when_it_is_soft(): void
    {
        foreach (['#524F3C' => '#D8D1B7', '#28ABE0' => '#EDD638', '#4A1D1D' => '#FFD22E'] as $main => $accent) {
            $this->assertSame(substr($main, 1), ClientColors::for(new Client(['name' => 'Test', 'print_primary_color' => $main, 'print_accent_color' => $accent]))['from']);
        }
    }

    public function test_a_false_ticket_is_refused(): void
    {
        $staff = $this->staff();
        $this->phone($staff, 'a');
        $this->remind($staff, '2026-12-15 10:00');
        $ticket = $this->run10s()[0]['aps']['attributes']['ticket'];
        $row = explode('.', $ticket)[0];
        foreach (range(1, 60) as $more) {   // some proofs look like a number with an exponent
            DB::table('live_activities')->insertOrIgnore(['id' => $row + $more, 'device_id' => 1, 'user_id' => $staff->id, 'reminder' => 'r1', 'remind_at' => now(), 'content' => '{}', 'started_at' => now()]);
            $this->assertTrue(LiveActivities::storeToken(LiveActivities::ticket($row + $more), str_repeat('e', 64)));
        }
        $this->postJson('/workspace/live-activities/ticket', ['ticket' => ((int) $row + 1).strstr($ticket, '.'), 'token' => str_repeat('e', 64)])->assertNotFound();
        $this->postJson('/workspace/live-activities/ticket', ['ticket' => $ticket, 'token' => str_repeat('e', 64)])->assertOk();
    }
}
