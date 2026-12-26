<?php

namespace Tests\Feature;

use App\Models\{Client, Role, Setting, User};
use App\Services\WorkspaceFcmPush;
use Carbon\Carbon;
use GuzzleHttp\Psr7\{Request, Response};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Storage};
use Minishlink\WebPush\MessageSentReport;
use Tests\TestCase;

class AndroidRemindersTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<int, array{token: string, data: array, replaces: ?string}> */
    private array $sent = [];
    private array $answer = [200, 'OK'];

    protected function setUp(): void
    {
        parent::setUp();
        config(['queue.connections.workspace-push.driver' => 'sync']);
        $this->mock(WorkspaceFcmPush::class)->shouldReceive('data')->andReturnUsing(function (string $token, array $data, ?string $replaces = null) {
            foreach ($data as $value) $this->assertIsString($value);   // Firebase takes only text
            $this->assertLessThan(4096, strlen(implode('', array_keys($data)).implode('', $data)));
            $this->sent[] = compact('token', 'data', 'replaces');
            return new MessageSentReport(new Request('POST', 'https://fcm.googleapis.com'), new Response($this->answer[0]), $this->answer[0] === 200, $this->answer[1]);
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

    private function cards(array $message): array
    {
        return json_decode($message['data']['cards'], true);
    }

    private function staff(string $role = 'staff-test'): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => $role]));
        return $user;
    }

    private function opens(User $user, string $letter = 'a')
    {
        return $this->actingAs($user)->postJson('/workspace/live-activities/android', ['token' => str_repeat($letter, 140)]);
    }

    private function remind(User $user, string $at, array $more = []): int
    {
        return DB::table('calendar_reminders')->insertGetId($more + ['created_by' => $user->id, 'user_id' => $user->id, 'subject_name' => 'Zak Music', 'note' => 'Send the video', 'remind_at' => Carbon::parse($at, 'Asia/Baghdad'), 'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_the_open_app_gets_the_day_and_the_closed_app_every_change(): void
    {
        [$staff, $other] = [$this->staff(), $this->staff()];
        $id = $this->remind($staff, '2026-12-15 21:30');
        $this->remind($other, '2026-12-15 10:00');
        $this->remind($staff, '2026-12-16 09:00');
        $answer = $this->opens($staff)->assertOk()->json();
        $due = Carbon::parse('2026-12-15 21:30', 'Asia/Baghdad')->timestamp;
        $this->assertCount(1, $answer['cards']);
        $this->assertSame(['r'.$id, 'Zak Music', 'Send the video', $due, 0, ''], array_values(array_diff_key($answer['cards'][0], ['colors' => 1])));
        $this->assertMatchesRegularExpression('/^[0-9A-F]{6}(,[0-9A-F]{6}){3}$/', $answer['cards'][0]['colors']);
        $this->assertSame([], $this->run10s(), 'The phone already knows all of it');

        $second = $this->remind($staff, '2026-12-15 11:00');
        $sent = $this->run10s();
        $this->assertCount(1, $sent);
        $this->assertSame(['reminders', 'reminders'], [$sent[0]['data']['kind'], $sent[0]['replaces']]);
        $this->assertSame(['r'.$second, 'r'.$id], array_column($this->cards($sent[0]), 'id'));
        $this->assertGreaterThan($answer['at'], (int) $sent[0]['data']['at'] + 1);

        DB::table('calendar_reminders')->where('id', $id)->update(['note' => 'Changed']);
        $this->assertSame('Changed', $this->cards($this->run10s()[0])[1]['note']);
        DB::table('calendar_reminders')->where('user_id', $staff->id)->delete();
        $this->assertSame([], $this->cards($this->run10s()[0]));
        $this->assertSame([], $this->run10s());
    }

    public function test_at_its_time_the_phone_is_told_so_it_shows_overdue(): void
    {
        $staff = $this->staff();
        $this->remind($staff, '2026-12-15 11:00');
        $this->opens($staff);
        $this->at('11:01');
        $this->assertCount(1, $this->run10s());
        $this->assertSame([], $this->run10s());
    }

    public function test_fridays_show_reminders_too(): void
    {
        $staff = $this->staff();
        $this->at('09:00', '2026-12-18');
        $this->opens($staff);
        $this->remind($staff, '2026-12-18 12:00');
        $this->assertCount(1, $this->cards($this->run10s()[0]));
        $this->assertCount(1, $this->opens($staff)->json('cards'));
    }

    public function test_nothing_new_with_reminder_push_off(): void
    {
        $staff = $this->staff();
        $this->at('09:00');
        $id = $this->remind($staff, '2026-12-15 12:00');
        $this->assertCount(1, $this->opens($staff)->json('cards'));
        Setting::set('reminder_notification_push', '0');
        $this->remind($staff, '2026-12-15 13:00');
        $this->assertSame([], $this->run10s());
        DB::table('calendar_reminders')->where('id', $id)->delete();
        $this->assertSame([], $this->cards($this->run10s()[0]), 'What is on the phone still goes away');
    }

    public function test_each_logo_travels_once(): void
    {
        Storage::fake('public');
        $image = imagecreatetruecolor(300, 200);
        imagefill($image, 0, 0, imagecolorallocate($image, 200, 30, 30));
        ob_start(); imagepng($image);
        Storage::disk('public')->put('clients/1/logo.png', ob_get_clean());
        $client = Client::create(['name' => 'Logo client', 'is_active' => true, 'main_logo_path' => 'clients/1/logo.png']);
        $staff = $this->staff();
        $this->opens($staff);
        $this->remind($staff, '2026-12-15 12:00', ['client_id' => $client->id, 'subject_name' => null]);
        $sent = $this->run10s();
        $this->assertSame(['reminder-logo', 'reminders'], array_map(fn ($message) => $message['data']['kind'], $sent));
        $this->assertSame($sent[0]['data']['name'], $this->cards($sent[1])[0]['logo']);
        $this->remind($staff, '2026-12-15 13:00', ['client_id' => $client->id, 'subject_name' => null]);
        $this->assertCount(1, $this->run10s());
        $this->assertCount(1, $this->opens($staff)->json('logos'));
    }

    public function test_five_long_kurdish_reminders_fit_in_one_message(): void
    {
        $staff = $this->staff();
        $this->opens($staff);
        foreach (range(10, 16) as $hour) $this->remind($staff, "2026-12-15 $hour:00", ['subject_name' => str_repeat('کوردی ', 20), 'note' => str_repeat('ڤیدیۆکە بنێرە ', 40)]);
        $cards = $this->cards($this->run10s()[0]);
        $this->assertSame([5, 2], [count($cards), $cards[0]['more']]);
    }

    public function test_signing_out_another_person_and_a_removed_app(): void
    {
        [$staff, $next] = [$this->staff(), $this->staff()];
        $this->remind($staff, '2026-12-15 12:00');
        $this->opens($staff);
        $this->assertSame([], $this->opens($next)->json('cards'));
        $this->assertSame([$next->id], DB::table('android_reminder_devices')->pluck('user_id')->all());
        $this->postJson('/workspace/logout')->assertOk();
        $this->assertSame(0, DB::table('android_reminder_devices')->count());

        $this->opens($staff);
        $this->remind($staff, '2026-12-15 13:00');
        $this->answer = [410, 'UNREGISTERED'];
        $this->run10s();
        $this->assertSame(0, DB::table('android_reminder_devices')->count());
    }

    public function test_clients_and_guests_get_nothing(): void
    {
        $client = $this->staff('client');
        $this->remind($client, '2026-12-15 12:00');
        $this->assertSame([], $this->opens($client)->json('cards') ?? []);
        $this->app['auth']->forgetGuards();
        $this->postJson('/workspace/live-activities/android', ['token' => 'short'])->assertStatus(401);
    }
}
