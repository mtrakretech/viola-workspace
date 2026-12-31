<?php

namespace Tests\Feature;

use App\Jobs\DeliverChatPush;
use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use App\Support\ChatFiles;
use App\Support\ChatVault;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Files of the chats in the outside store, sending in parts and messages that are seen before their file is there. */
class ChatVaultTest extends TestCase
{
    use RefreshDatabase;

    private const NEW = ['X-Viola-Files' => '2'];
    private const PART = 6291456;

    private User $admin; private User $sara; private User $karo; private string $home; private string $team;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local'); Queue::fake();
        $this->home = sys_get_temp_dir().'/'.uniqid('vault'); mkdir($this->home);
        $this->admin = $this->person('super-admin', 'Admin'); $this->sara = $this->person('designer', 'Sara'); $this->karo = $this->person('designer', 'Karo');
        $this->team = collect($this->actingAs($this->admin)->getJson('/workspace/chats')->json('chats'))->firstWhere('kind', 'team')['id'];
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->home);
        parent::tearDown();
    }

    private function person(string $role, string $name, ?int $client = null): User
    {
        $user = User::factory()->create(['is_active' => true, 'name' => $name, 'client_id' => $client]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => ucfirst($role)]));
        return $user->fresh();
    }

    /** Puts the pretend store in place and turns on what is named. */
    private function vault(string ...$on): void
    {
        file_put_contents("$this->home/vault", "#!/bin/sh\nexec '".PHP_BINARY."' '".base_path('tests/Fixtures/pretend-vault.php')."' \"\$@\"\n"); chmod("$this->home/vault", 0755);
        config(['services.chat_files.program' => "$this->home/vault", 'services.chat_files.home' => $this->home]);
        foreach (['copy', 'clear', 'big'] as $one) config(["services.chat_files.$one" => in_array($one, $on, true)]);
    }

    private function pretend(array $say): void { file_put_contents("$this->home/say", json_encode($say)); }
    /** @return list<string> what the store was asked, e.g. "put" */
    private function asked(?string $verb = null): array
    {
        $all = array_map(fn ($line) => explode(' ', $line)[0], @file("$this->home/calls", FILE_IGNORE_NEW_LINES) ?: []);
        return $verb ? array_values(array_filter($all, fn ($one) => $one === $verb)) : $all;
    }
    private function work(): void { ChatVault::work(20); }
    private function row(string $folder, string $part = 'file'): ?object { return DB::table('workspace_chat_vault')->where('folder', $folder)->where('part', $part)->first(); }
    private function tools(): void
    {
        $tools = collect(['/opt/homebrew/bin', '/usr/bin'])->first(fn ($one) => is_executable("$one/ffmpeg") && is_executable("$one/ffprobe"));
        if (!$tools) $this->markTestSkipped('ffmpeg is not here.');
        config(['services.client_assets.video_tools' => $tools]);
    }

    private function part(string $upload, string $bytes, int $offset, int $size, array $headers = self::NEW, ?User $user = null)
    {
        return $this->actingAs($user ?? $this->sara)->withHeaders($headers + ['X-Viola-Files' => ''])->post('/workspace/chats/upload', ['upload' => $upload, 'offset' => $offset, 'size' => $size,
            'file' => UploadedFile::fake()->createWithContent('a', $bytes)], ['Accept' => 'application/json']);
    }

    /** All of it in parts of 6 MiB. */
    private function upload(string $bytes, array $headers = self::NEW): string
    {
        $id = (string) Str::uuid();
        foreach (str_split($bytes, self::PART) as $number => $part) $this->part($id, $part, $number * self::PART, strlen($bytes), $headers)->assertOk();
        return $id;
    }

    private function say(array $what, array $headers = self::NEW, ?User $user = null)
    {
        return $this->actingAs($user ?? $this->sara)->withHeaders($headers + ['X-Viola-Files' => ''])->postJson("/workspace/chats/$this->team/messages", $what + ['id' => (string) Str::uuid()]);
    }

    /** A file that is there as today. @return array{message: array, folder: string, path: string} */
    private function sent(string $bytes, string $name = 'a.bin', string $kind = 'file', array $headers = []): array
    {
        $message = $this->say(['media' => [['upload' => $this->upload($bytes, $headers), 'kind' => $kind, 'name' => $name]]], $headers)->assertCreated()->json('message');
        return ['message' => $message, 'folder' => DB::table('workspace_chat_files')->where('id', $message['media'][0]['id'])->value('folder'), 'path' => strstr($message['media'][0]['address'], '/workspace/')];
    }

    private function open(string $path, array $headers = [], ?User $user = null)
    {
        $answer = $this->actingAs($user ?? $this->karo)->withHeaders(['X-Viola-Files' => '', 'Range' => '', 'If-Range' => '', 'X-Viola-Story-File' => ''])->get($path, $headers);
        return $answer;
    }

    private function body($answer): string
    {
        $base = $answer->baseResponse;
        if ($base instanceof \Symfony\Component\HttpFoundation\StreamedResponse) return $answer->streamedContent();
        ob_start(); $base->sendContent(); return ob_get_clean();
    }

    /** As if it left the shelf. */
    private function away(string $folder, string $name = 'file'): void
    {
        Storage::disk('local')->delete("chats/$folder/$name");
        DB::table('workspace_chat_vault')->where('folder', $folder)->where('part', 'file')->update(['shelf_at' => null]);
    }

    private function picture(int $width, int $height): string { $fake = UploadedFile::fake()->image('a.jpg', $width, $height); return file_get_contents($fake->getPathname()); }
    private function poster(): string { return $this->upload($this->picture(1600, 800)); }

    private function waiting(int $size, array $more = [], ?string $upload = null)
    {
        return $this->say(['text' => 'Big one', 'media' => [$more + ['upload' => $upload ?? (string) Str::uuid(), 'kind' => 'file', 'name' => 'big.bin', 'waiting' => true, 'size' => $size]]]);
    }

    private function talk(User $user, array $headers = [], string $query = ''): array
    {
        return $this->actingAs($user)->withHeaders($headers + ['X-Viola-Files' => ''])->getJson("/workspace/chats/$this->team/messages$query")->assertOk()->json();
    }

    private function phone(User $user): void
    {
        DB::table('workspace_push_subscriptions')->insert(['user_id' => $user->id, 'endpoint_hash' => hash('sha256', Str::random()), 'subscription' => \Illuminate\Support\Facades\Crypt::encryptString(json_encode(['endpoint' => 'https://apns.violakrd.app/'.bin2hex(random_bytes(40)), 'keys' => ['p256dh' => bin2hex(random_bytes(40)), 'auth' => 'a'], 'source' => 'native'])), 'created_at' => now(), 'updated_at' => now()]);
    }

    private function notices(): int { return DB::table('workspace_announcements')->count(); }

    // B and F: what a phone may send and keep

    public function test_the_limits_are_those_of_today_until_big_files_are_on_and_the_app_can_send_them(): void
    {
        $limits = fn (array $headers) => $this->actingAs($this->sara)->withHeaders($headers + ['X-Viola-Files' => ''])->getJson('/workspace/chats')->assertOk()->json('files');
        $today = ['limits' => ['photo' => 30, 'video' => 300, 'voice' => 20, 'music' => 50, 'file' => 100], 'phone' => 50];
        $this->assertSame($today, $limits([])); $this->assertSame($today, $limits(self::NEW));
        $this->vault('big');
        $this->assertSame($today, $limits([]));
        $this->assertSame(['photo' => 30, 'video' => 1700, 'voice' => 20, 'music' => 1700, 'file' => 1700], $limits(self::NEW)['limits']);
        $size = 1000 * 1048576;
        $this->part((string) Str::uuid(), 'x', 0, $size, [])->assertUnprocessable();
        $this->part((string) Str::uuid(), 'x', 0, $size)->assertOk();
        $this->part((string) Str::uuid(), 'x', 0, 1701 * 1048576)->assertUnprocessable();
        $this->waiting(1701 * 1048576)->assertUnprocessable()->assertJsonPath('message', 'The file is larger than 1700 MB.');
        $this->waiting(31 * 1048576, ['kind' => 'photo', 'name' => 'a.jpg'])->assertUnprocessable();
        config(['services.chat_files.big' => false]);
        $this->waiting(101 * 1048576)->assertUnprocessable()->assertJsonPath('message', 'The file is larger than 100 MB.');
    }

    public function test_only_a_super_admin_says_how_much_a_phone_keeps(): void
    {
        $client = Client::create(['name' => 'Rose', 'is_active' => true]);
        $inside = $this->person('client', 'Inside', $client->id); $outside = $this->person('client', 'Outside', $client->id);
        $rose = collect($this->actingAs($this->admin)->getJson('/workspace/chats')->json('chats'))->firstWhere('kind', 'client')['id'];
        $this->postJson("/workspace/chats/$rose/people", ['people' => [$inside->id]])->assertOk();
        $this->putJson("/workspace/chats/storage/{$this->karo->id}", ['gb' => 100])->assertOk()->assertExactJson(['ok' => true]);
        $people = collect($this->getJson('/workspace/chats/storage')->assertOk()->json('people'))->pluck('gb', 'id')->all();
        $this->assertSame(100, $people[$this->karo->id]); $this->assertSame(50, $people[$this->sara->id]);
        $this->assertArrayHasKey($inside->id, $people); $this->assertArrayNotHasKey($outside->id, $people);
        foreach ([0, 1001, 'x'] as $wrong) $this->putJson("/workspace/chats/storage/{$this->karo->id}", ['gb' => $wrong])->assertUnprocessable();
        $this->putJson('/workspace/chats/storage/999999', ['gb' => 5])->assertNotFound();
        $this->assertSame(100, $this->actingAs($this->karo)->getJson('/workspace/chats')->json('files.phone'));
        $this->getJson('/workspace/chats/storage')->assertForbidden();
        $this->putJson("/workspace/chats/storage/{$this->karo->id}", ['gb' => 1000])->assertForbidden();
    }

    // C: sending in parts

    public function test_parts_come_in_any_order_and_may_be_repeated(): void
    {
        $bytes = random_bytes(2 * self::PART + 1000); $size = strlen($bytes); $id = (string) Str::uuid(); [$a, $b, $c] = str_split($bytes, self::PART);
        $ask = fn () => $this->actingAs($this->sara)->getJson("/workspace/chats/upload/$id")->assertOk()->json();
        $this->assertSame(['received' => 0, 'parts' => []], $ask());
        $this->part($id, $c, 2 * self::PART, $size)->assertOk()->assertExactJson(['received' => 0, 'size' => $size]);
        $this->assertSame(['received' => 0, 'parts' => [2]], $ask());
        $this->part($id, $a, 0, $size)->assertExactJson(['received' => self::PART, 'size' => $size]);
        $this->part($id, $a, 0, $size)->assertExactJson(['received' => self::PART, 'size' => $size]);
        $this->assertSame(['received' => self::PART, 'parts' => [0, 2]], $ask());
        $this->say(['media' => [['upload' => $id, 'kind' => 'file', 'name' => 'a']]])->assertUnprocessable(); // a hole in the middle
        $this->part($id, $b, self::PART, $size)->assertExactJson(['received' => $size, 'size' => $size]);
        $this->assertSame([0, 1, 2], $ask()['parts']);
        // Nobody asks about, or writes into, what somebody else sends.
        $this->assertSame(['received' => 0, 'parts' => []], $this->actingAs($this->karo)->getJson("/workspace/chats/upload/$id")->json());
        $path = strstr($this->say(['media' => [['upload' => $id, 'kind' => 'file', 'name' => 'a']]])->assertCreated()->json('message.media.0.address'), '/workspace/');
        $this->assertSame(hash('sha256', $bytes), hash('sha256', $this->body($this->open($path))));
        $this->assertDatabaseCount('workspace_chat_uploads', 0);
    }

    public function test_small_parts_one_after_the_other_still_work_in_the_new_apps(): void
    {
        $id = (string) Str::uuid();
        $this->part($id, 'abc', 0, 9)->assertJsonPath('received', 3);
        $this->part($id, 'ghi', 6, 9)->assertStatus(409);
        $this->part($id, 'def', 3, 9)->assertJsonPath('received', 6);
        $this->part($id, 'ghi', 6, 10)->assertStatus(409); // another size is another file
        $this->part($id, 'ghi', 6, 9)->assertJsonPath('received', 9);
    }

    public function test_an_unfinished_upload_stays_a_day_after_its_last_part(): void
    {
        $id = (string) Str::uuid(); $this->part($id, 'abc', 0, 9);
        $this->travel(23)->hours(); ChatFiles::prune(); $this->assertDatabaseCount('workspace_chat_uploads', 1);
        $this->travel(2)->hours();
        touch(Storage::disk('local')->path(ChatFiles::part($this->sara->id, $id)), now()->subHours(25)->getTimestamp());
        ChatFiles::prune();
        $this->assertDatabaseCount('workspace_chat_uploads', 0); $this->assertSame([], Storage::disk('local')->files('chats/uploads'));
    }

    // D: seen at once

    public function test_a_big_file_is_seen_while_it_is_on_its_way_and_rings_when_it_is_ready(): void
    {
        $this->phone($this->karo); $bytes = random_bytes(2 * self::PART); $size = strlen($bytes); $upload = (string) Str::uuid();
        $message = $this->waiting($size, ['kind' => 'music', 'name' => 'song.wav'], $upload)->assertCreated()->json('message');
        $media = $message['media'][0]; $path = strstr($media['address'], '/workspace/');
        $this->assertSame([0, $size, null], [$media['waiting'], $media['bytes'], $media['preview']]);
        Queue::assertNotPushed(DeliverChatPush::class);
        $this->actingAs($this->karo)->withHeaders(self::NEW)->getJson($path)->assertStatus(409)->assertExactJson(['message' => 'This file is still on its way.']);
        $before = $this->talk($this->karo, self::NEW)['revision'];
        $this->travel(6)->seconds();
        $this->part($upload, substr($bytes, self::PART), self::PART, $size)->assertOk();
        $news = $this->talk($this->karo, self::NEW, "?since=$before");
        $this->assertSame(50, $news['messages'][0]['media'][0]['waiting']); $this->assertGreaterThan($before, $news['revision']);
        $ready = fn (User $who) => $this->actingAs($who)->withHeaders(self::NEW)->postJson("/workspace/chats/$this->team/messages/{$message['id']}/ready");
        $ready($this->sara)->assertStatus(409);
        // At most one change in five seconds.
        $this->part($upload, substr($bytes, 0, self::PART), 0, $size)->assertOk();
        $this->assertSame($news['revision'], $this->talk($this->karo, self::NEW)['revision']);
        $ready($this->karo)->assertForbidden();
        $done = $ready($this->sara)->assertOk()->json('message.media.0');
        $this->assertArrayHasKey('waiting', $done); $this->assertNull($done['waiting']); $this->assertSame($size, $done['bytes']);
        $ready($this->sara)->assertOk()->assertJsonPath('message.media.0.waiting', null);
        Queue::assertPushed(DeliverChatPush::class, 1);
        $this->assertSame(hash('sha256', $bytes), hash('sha256', $this->body($this->open($path))));
        $this->assertDatabaseCount('workspace_chat_uploads', 0); $this->assertSame([], Storage::disk('local')->files('chats/uploads'));
    }

    public function test_an_older_app_gets_the_message_only_when_it_is_ready(): void
    {
        $upload = $this->upload('0123456789'); $this->say(['text' => 'First'], []);
        $before = $this->talk($this->karo)['revision'];
        $message = $this->waiting(10, [], $upload)->assertCreated()->json('message');
        $this->assertCount(1, array_filter($this->talk($this->karo)['messages'], fn ($one) => $one['from']));
        $this->assertSame([], $this->talk($this->karo, [], "?since=$before")['messages']);
        $list = fn (array $headers) => collect($this->actingAs($this->karo)->withHeaders($headers + ['X-Viola-Files' => ''])->getJson('/workspace/chats')->json('chats'))->firstWhere('id', $this->team);
        $this->assertSame(['First', 1], [$list([])['last']['text'], $list([])['unread']]);
        $this->assertSame(['Big one', 2], [$list(self::NEW)['last']['text'], $list(self::NEW)['unread']]);
        $this->assertSame([], $this->actingAs($this->karo)->withHeaders(['X-Viola-Files' => ''])->postJson('/workspace/chats/search', ['words' => 'Big'])->json('found'));
        $this->open(strstr($message['media'][0]['address'], '/workspace/'))->assertNotFound();
        $this->actingAs($this->sara)->withHeaders(self::NEW)->postJson("/workspace/chats/$this->team/messages/{$message['id']}/ready")->assertOk();
        $news = $this->talk($this->karo, [], "?since=$before")['messages'];
        $this->assertSame([$message['id']], array_column($news, 'id')); $this->assertArrayNotHasKey('waiting', $news[0]['media'][0]);
        $this->assertSame('Big one', $list([])['last']['text']);
    }

    public function test_somebody_who_read_on_meanwhile_still_hears_of_it(): void
    {
        $this->phone($this->karo);
        $message = $this->waiting(10, [], $this->upload('0123456789'))->json('message'); $this->say(['text' => 'Later'], []);
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $this->team]]])->assertOk();
        $this->actingAs($this->sara)->withHeaders(self::NEW)->postJson("/workspace/chats/$this->team/messages/{$message['id']}/ready")->assertOk();
        $job = Queue::pushed(DeliverChatPush::class)->last();
        $payload = (new \ReflectionMethod($job, 'payload'))->invoke($job, DB::table('workspace_push_subscriptions')->first());
        $this->assertSame('Sara: Big one', $payload['body'] ?? null);
    }

    public function test_a_waiting_photo_or_video_shows_the_small_picture_of_the_phone(): void
    {
        $message = $this->waiting(25 * 1048576, ['kind' => 'video', 'name' => 'a.mp4', 'poster' => $this->poster(), 'width' => 1920, 'height' => 960, 'seconds' => 12.5])->assertCreated()->json('message');
        $media = $message['media'][0];
        $this->assertSame([1920, 960], [$media['width'], $media['height']]); $this->assertEquals(12.5, $media['seconds']);
        $picture = $this->open(strstr($media['preview'], '/workspace/'), self::NEW)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->assertSame(720, getimagesizefromstring($this->body($picture))[0]);
        $this->assertSame([], Storage::disk('local')->files('chats/uploads'));
        $this->say(['media' => [['upload' => (string) Str::uuid(), 'kind' => 'video', 'waiting' => true, 'size' => 10, 'poster' => $this->upload('no picture')]]])->assertUnprocessable();
    }

    public function test_a_waiting_message_holds_one_file_and_only_new_apps_send_one(): void
    {
        $one = fn () => ['upload' => (string) Str::uuid(), 'kind' => 'file', 'name' => 'a', 'waiting' => true, 'size' => 10];
        $this->say(['media' => [$one(), $one()]])->assertUnprocessable();
        $this->say(['media' => [array_diff_key($one(), ['size' => 1])]])->assertUnprocessable();
        $this->say(['media' => [$one()]], [])->assertUnprocessable(); // the upload is not there
        $this->say(['media' => [['upload' => 'x'] + $one()]])->assertUnprocessable();
        $waiting = $this->waiting(10)->json('message');
        $this->say(['media' => [['file' => $waiting['media'][0]['id']]]])->assertUnprocessable(); // forwarding has to wait
    }

    public function test_deleting_a_waiting_message_cancels_it(): void
    {
        $upload = (string) Str::uuid(); $this->part($upload, '0123456789', 0, 20)->assertOk();
        $message = $this->waiting(20, [], $upload)->assertCreated()->json('message');
        $this->actingAs($this->sara)->withHeaders(self::NEW)->postJson("/workspace/chats/$this->team/messages/delete", ['ids' => [$message['id']]])->assertOk();
        $this->assertSame([], Storage::disk('local')->allFiles('chats')); $this->assertDatabaseCount('workspace_chat_uploads', 0);
        $this->postJson("/workspace/chats/$this->team/messages/{$message['id']}/ready")->assertNotFound();
    }

    public function test_a_waiting_message_without_a_part_for_a_day_goes_away(): void
    {
        $message = $this->waiting(20)->json('message'); $before = $this->talk($this->karo, self::NEW)['revision'];
        $this->travel(23)->hours(); ChatFiles::prune();
        $this->assertSame([], $this->talk($this->karo, self::NEW, "?since=$before")['gone']);
        $this->travel(2)->hours(); ChatFiles::prune();
        $this->assertSame([$message['id']], $this->talk($this->karo, self::NEW, "?since=$before")['gone']);
        $this->assertSame([], Storage::disk('local')->allFiles('chats'));
    }

    public function test_a_very_big_video_is_prepared_by_the_worker(): void
    {
        $this->tools(); config(['services.chat_files.worker_video_mb' => 0]); $this->phone($this->karo);
        exec(config('services.client_assets.video_tools')."/ffmpeg -v error -f lavfi -i testsrc=s=320x240:d=1 -pix_fmt yuv420p -metadata comment=hidden-place $this->home/a.mp4");
        $bytes = file_get_contents("$this->home/a.mp4");
        $message = $this->waiting(strlen($bytes), ['kind' => 'video', 'name' => 'a.mp4', 'width' => 1, 'height' => 1], $this->upload($bytes))->json('message');
        $ready = fn () => $this->actingAs($this->sara)->withHeaders(self::NEW)->postJson("/workspace/chats/$this->team/messages/{$message['id']}/ready");
        $ready()->assertStatus(202)->assertJsonPath('working', true)->assertJsonPath('message.media.0.waiting', 100);
        $ready()->assertStatus(202); Queue::assertNothingPushed();
        $before = $this->talk($this->karo)['revision'];
        $this->work(); // without an outside store too
        $film = $this->talk($this->karo, self::NEW, "?since=$before")['messages'][0]['media'][0];
        $this->assertSame([null, 320, 240], [$film['waiting'], $film['width'], $film['height']]); $this->assertNotNull($film['preview']);
        $this->assertStringNotContainsString('hidden-place', $this->body($this->open(strstr($film['address'], '/workspace/'))->assertOk()));
        Queue::assertPushed(DeliverChatPush::class, 1); $ready()->assertOk();
    }

    public function test_a_file_that_cannot_be_prepared_says_so(): void
    {
        $this->tools();
        foreach ([300, 0] as $limit) {
            config(['services.chat_files.worker_video_mb' => $limit]);
            $message = $this->waiting(10, ['kind' => 'video', 'name' => 'a.mp4'], $this->upload('0123456789'))->json('message');
            $ready = fn () => $this->actingAs($this->sara)->withHeaders(self::NEW)->postJson("/workspace/chats/$this->team/messages/{$message['id']}/ready");
            if ($limit === 0) { $ready()->assertStatus(202); $this->work(); }
            $this->assertNotSame('', $ready()->assertUnprocessable()->json('message'));
            $this->assertSame(-1, collect($this->talk($this->sara, self::NEW)['messages'])->firstWhere('id', $message['id'])['media'][0]['waiting']);
        }
    }

    // The outside store: copying

    public function test_nothing_goes_out_while_the_switch_is_off(): void
    {
        $this->sent('words'); $this->work(); $this->assertDatabaseCount('workspace_chat_vault', 0);
        config(['services.chat_files.copy' => true]); // but no program
        $this->sent('words'); $this->work(); $this->assertDatabaseCount('workspace_chat_vault', 0);
        $this->vault();
        $this->sent('words'); $this->work(); $this->assertDatabaseCount('workspace_chat_vault', 0); $this->assertSame([], $this->asked());
    }

    public function test_a_new_file_and_its_picture_go_out_and_stay_on_the_shelf(): void
    {
        $this->vault('copy');
        $one = $this->sent($this->picture(900, 900), 'a.jpg', 'photo');
        $this->assertSame([], $this->asked()); // never inside the request
        $this->assertSame('waiting', $this->row($one['folder'])->status);
        $this->work();
        foreach (['file' => 'media.jpg', 'preview' => 'poster.jpg'] as $part => $name) {
            $row = $this->row($one['folder'], $part); $path = Storage::disk('local')->path("chats/{$one['folder']}/$name");
            $this->assertSame(['checked', hash_file('sha256', $path), filesize($path)], [$row->status, $row->sha256, (int) $row->bytes]);
            $this->assertNotNull($row->checked_at); $this->assertGreaterThan(0, $row->message_id);
        }
        $this->work(); $this->assertCount(2, $this->asked('put'));
        // A forwarded file is stored once.
        $this->say(['media' => [['file' => $one['message']['media'][0]['id']]]], [])->assertCreated();
        $this->work(); $this->assertCount(2, $this->asked('put'));
    }

    public function test_deleting_the_last_message_drops_the_file_outside_too(): void
    {
        $this->vault('copy'); $one = $this->sent('words'); $again = $this->say(['media' => [['file' => $one['message']['media'][0]['id']]]], [])->json('message'); $this->work();
        $delete = fn ($id) => $this->actingAs($this->sara)->postJson("/workspace/chats/$this->team/messages/delete", ['ids' => [$id]])->assertOk();
        $delete($one['message']['id']); $this->work(); $this->assertSame([], $this->asked('drop'));
        config(['services.chat_files.copy' => false]); // also with the switch off
        $delete($again['id']); $this->assertSame([], $this->asked('drop'));
        $this->pretend(['drop' => ['exit' => 5]]); $this->work(); $this->assertDatabaseCount('workspace_chat_vault', 1);
        $this->pretend([]); $this->travel(2)->minutes(); $this->work();
        $this->assertDatabaseCount('workspace_chat_vault', 0); $this->assertSame([], glob("$this->home/store-*"));
        // One that never went out is only forgotten.
        config(['services.chat_files.copy' => true]); $delete($this->sent('more')['message']['id']); $this->work();
        $this->assertDatabaseCount('workspace_chat_vault', 0);
    }

    public function test_when_told_to_wait_nothing_is_asked_until_then(): void
    {
        $this->vault('copy'); $this->sent('one'); $this->sent('two'); $this->pretend(['put' => ['exit' => 4, 'wait' => 90]]);
        $this->work(); $this->assertCount(1, $this->asked('put'));
        $this->pretend([]); $this->travel(80)->seconds(); $this->work(); $this->assertCount(1, $this->asked('put'));
        $this->travel(20)->seconds(); $this->work(); $this->assertCount(3, $this->asked('put'));
        $this->assertSame(2, DB::table('workspace_chat_vault')->where('status', 'checked')->count());
    }

    public function test_a_failure_is_tried_again_with_growing_pauses_and_alerts_once_after_six_hours(): void
    {
        $this->vault('copy'); $this->sent('one'); $two = $this->sent('two'); $this->pretend(['put' => ['exit' => 5]]);
        $this->work(); $this->assertCount(2, $this->asked('put')); $this->work(); $this->assertCount(2, $this->asked('put'));
        $this->assertSame(['failed', 1, 'Pretended'], [($row = $this->row($two['folder']))->status, (int) $row->tries, $row->last_error]);
        $this->travel(61)->seconds(); $this->work(); $this->assertCount(4, $this->asked('put'));
        $this->travel(61)->seconds(); $this->work(); $this->assertCount(4, $this->asked('put')); // two minutes now
        $this->travel(5)->hours(); $this->work(); $this->assertSame(0, $this->notices());
        $this->travel(62)->minutes(); $this->work(); $this->assertSame(1, $this->notices());
        $this->assertSame([$this->admin->id], DB::table('workspace_announcement_recipients')->pluck('user_id')->map(intval(...))->all());
        $this->travel(2)->hours(); $this->work(); $this->assertSame(1, $this->notices());
        $this->pretend([]); $this->travel(2)->hours(); $this->work();
        $this->assertSame(2, DB::table('workspace_chat_vault')->where('status', 'checked')->whereNull('failing_since')->count());
    }

    public function test_a_file_that_was_cut_short_outside_does_not_count_as_copied(): void
    {
        $this->vault('copy'); $one = $this->sent('words'); $this->pretend(['put' => ['exit' => 6]]); $this->work();
        $this->assertSame('failed', $this->row($one['folder'])->status); $this->assertNull($this->row($one['folder'])->checked_at);
    }

    public function test_there_is_never_a_second_worker_or_a_second_copy_at_once(): void
    {
        $this->vault('copy'); $this->sent('one'); $this->sent('two'); $this->pretend(['put' => ['slow' => 2.5]]);
        $lock = fopen(ChatVault::path('worker.lock'), 'ce'); flock($lock, LOCK_EX);
        $this->work(); $this->assertSame([], $this->asked()); fclose($lock);
        // A shift that ends leaves its copy to finish alone; the next one waits for it and writes down how it went.
        ChatVault::work(0.5);
        for ($look = 0; $look < 100 && !$this->asked('put'); $look++) usleep(50_000); // a busy computer starts it late
        $this->assertCount(1, $this->asked('put'));
        ChatVault::work(0.1); $this->assertCount(1, $this->asked('put'));
        $this->work(); $this->assertCount(2, $this->asked('put'));
        $this->assertSame(2, DB::table('workspace_chat_vault')->where('status', 'checked')->count());
    }

    // The shelf

    public function test_files_leave_the_shelf_after_a_week_when_their_copy_was_looked_at_within_a_day(): void
    {
        $this->vault('copy'); $disk = Storage::disk('local');
        $one = $this->sent($this->picture(900, 900), 'a.jpg', 'photo'); $this->work();
        $file = "chats/{$one['folder']}/media.jpg";
        $this->travel(8)->days(); $this->work(); $this->assertTrue($disk->exists($file)); // the switch is off
        config(['services.chat_files.clear' => true]); $this->travel(-3)->days(); $this->work(); $this->assertTrue($disk->exists($file)); $this->travel(3)->days();
        $this->pretend(['check' => ['exit' => 5]]); $this->work(); $this->assertTrue($disk->exists($file));
        $this->pretend([]); $this->travel(2)->hours(); $this->work();
        $this->assertFalse($disk->exists($file)); $this->assertTrue($disk->exists("chats/{$one['folder']}/poster.jpg")); $this->assertNull($this->row($one['folder'])->shelf_at);
    }

    public function test_a_copy_that_is_gone_or_changed_is_made_again_and_the_file_stays(): void
    {
        $this->vault('copy', 'clear'); $one = $this->sent('words'); $this->work(); array_map('unlink', glob("$this->home/store-*"));
        $this->travel(8)->days(); $this->work();
        $this->assertCount(2, $this->asked('put')); $this->assertCount(1, glob("$this->home/store-*"));
        // What lies on the shelf is not what was copied: it never goes.
        $two = $this->sent('right'); $this->work(); Storage::disk('local')->put("chats/{$two['folder']}/file", 'wrong');
        $this->travel(8)->days(); $this->work(); $this->assertTrue(Storage::disk('local')->exists("chats/{$two['folder']}/file"));
    }

    public function test_above_its_size_the_shelf_lets_the_oldest_go_first(): void
    {
        $this->vault('copy', 'clear'); config(['services.chat_files.shelf_gb' => 25 / 1073741824]);
        $old = $this->sent('0123456789'); $this->travel(1)->minutes(); $middle = $this->sent('0123456789'); $this->travel(1)->minutes(); $new = $this->sent('0123456789'); $this->work();
        $there = fn ($one) => Storage::disk('local')->exists("chats/{$one['folder']}/file");
        $this->assertSame([false, true, true], [$there($old), $there($middle), $there($new)]);
    }

    // E: opening

    public function test_an_older_file_comes_back_and_answers_the_same(): void
    {
        $this->vault('copy'); $one = $this->sent('0123456789', 'words.txt'); $this->work();
        $same = fn ($answer) => [$answer->baseResponse->getStatusCode(), $this->body($answer), $answer->headers->get('Content-Type'), $answer->headers->get('Content-Disposition'), $answer->headers->get('Content-Length'), $answer->headers->get('Cache-Control')];
        $before = $same($this->open($one['path'])); $this->away($one['folder']);
        $this->assertSame($before, $same($this->open($one['path'])));
        $this->assertTrue(Storage::disk('local')->exists("chats/{$one['folder']}/file")); $this->assertNotNull($this->row($one['folder'])->shelf_at);
        $this->open($one['path']); $this->assertCount(1, $this->asked('get'));
        $this->assertSame(['2', '2'], file("$this->home/procs", FILE_IGNORE_NEW_LINES)); // the host allows few threads, for the put as for the get
        $stranger = $this->person('client', 'Stranger');
        $this->away($one['folder']); $this->open($one['path'], [], $stranger)->assertNotFound(); $this->assertCount(1, $this->asked('get'));
    }

    public function test_a_large_older_file_is_passed_on_in_the_part_that_was_asked(): void
    {
        $this->vault('copy'); config(['services.chat_files.fetch_mb' => 0]); $bytes = random_bytes(3000000);
        $one = $this->sent($bytes, 'a.bin'); $this->work(); $this->away($one['folder']);
        $whole = $this->open($one['path'])->assertOk()->assertHeader('Content-Length', '3000000')->assertHeader('Accept-Ranges', 'bytes');
        $this->assertTrue($this->body($whole) === $bytes); $tag = $whole->headers->get('ETag');
        foreach (['bytes=0-1' => [0, 1], 'bytes=1000000-' => [1000000, 2999999], 'bytes=-5' => [2999995, 2999999], 'bytes=9-99999999' => [9, 2999999]] as $range => [$from, $to]) {
            $part = $this->open($one['path'], ['Range' => $range])->assertStatus(206)->assertHeader('Content-Range', "bytes $from-$to/3000000")->assertHeader('Content-Length', (string) ($to - $from + 1));
            $this->assertTrue($this->body($part) === substr($bytes, $from, $to - $from + 1), $range);
        }
        $this->open($one['path'], ['Range' => 'bytes=3000000-'])->assertStatus(416)->assertHeader('Content-Range', 'bytes */3000000');
        $this->open($one['path'], ['Range' => 'bytes=0-1', 'If-Range' => '"another"'])->assertOk();
        $this->open($one['path'], ['Range' => 'bytes=0-1', 'If-Range' => $tag])->assertStatus(206);
        $this->assertFalse(Storage::disk('local')->exists("chats/{$one['folder']}/file"));
    }

    public function test_a_phone_that_stops_loading_gives_its_place_back(): void
    {
        $this->vault('copy'); config(['services.chat_files.fetch_mb' => 0, 'services.chat_files.wait_seconds' => 0]); $bytes = random_bytes(4000000);
        $one = $this->sent($bytes); $this->work(); $this->away($one['folder']); $row = $this->row($one['folder']);
        for ($time = 0; $time < 6; $time++) { // more often than there are places
            $pieces = ChatVault::read($row); $this->assertNotNull($pieces); $this->assertStringStartsWith($pieces->current(), $bytes); unset($pieces);
        }
        $all = array_map(fn () => ChatVault::read($row), range(1, 5)); $this->assertCount(4, array_filter($all));
    }

    public function test_the_gateway_is_told_to_ask_again_for_what_only_the_server_can_send(): void
    {
        $this->vault('copy'); $one = $this->sent('0123456789'); $gateway = ['X-Viola-Story-File' => '1', 'X-Viola-Again' => '1'];
        $this->open($one['path'], $gateway)->assertOk()->assertHeader('X-Viola-Again', '1')->assertContent('');
        $this->open($one['path'], ['X-Viola-Story-File' => '1'])->assertOk()->assertHeaderMissing('X-Viola-Again'); // an older gateway
        $photo = $this->sent($this->picture(900, 900), 'a.jpg', 'photo'); $this->work(); config(['services.chat_files.fetch_mb' => 0]); $this->away($photo['folder'], 'media.jpg');
        $this->open($photo['path'], ['X-Viola-Story-File' => '1'])->assertOk()->assertHeader('X-Viola-Story-File', "chats/{$photo['folder']}/media.jpg");
        $this->assertSame([], $this->asked('get'));
    }

    public function test_when_the_store_cannot_be_reached_the_words_say_so(): void
    {
        $this->vault('copy'); $one = $this->sent('0123456789'); $this->work(); $this->away($one['folder']);
        foreach ([20, 0] as $limit) foreach ([3, 4, 5, 6] as $exit) {
            config(['services.chat_files.fetch_mb' => $limit]); $this->pretend(['get' => ['exit' => $exit]]);
            $this->actingAs($this->karo)->getJson($one['path'])->assertStatus(503)->assertExactJson(['message' => 'Not available right now. Try again.']);
        }
        config(['services.chat_files.fetch_mb' => 20]); $this->pretend([]); // four are at it already
        config(['services.chat_files.wait_seconds' => 0]);
        $locks = array_map(function ($n) { $lock = fopen(ChatVault::path("get-$n.lock"), 'ce'); flock($lock, LOCK_EX); return $lock; }, range(1, 4));
        $calls = count($this->asked('get')); $this->getJson($one['path'])->assertStatus(503); $this->assertCount($calls, $this->asked('get'));
        fclose($locks[2]); $this->getJson($one['path'])->assertOk();
    }

    public function test_a_file_that_comes_back_changed_is_never_shown(): void
    {
        $this->vault('copy'); $one = $this->sent('0123456789'); $this->work(); $this->away($one['folder']);
        DB::table('workspace_chat_vault')->update(['sha256' => str_repeat('0', 64)]);
        $this->getJson($one['path'])->assertStatus(503); $this->assertFalse(Storage::disk('local')->exists("chats/{$one['folder']}/file"));
        $this->assertSame([], array_filter(Storage::disk('local')->allFiles('chats/'.$one['folder'])));
    }

    // Safety stop

    public function test_a_full_shelf_refuses_only_large_files_and_says_so_once(): void
    {
        $this->vault('big'); $large = 101 * 1048576;
        $this->waiting($large)->assertCreated();
        config(['services.chat_files.budget_gb' => 0.05]); // the file on its way counts already
        $this->waiting($large)->assertUnprocessable()->assertJsonPath('message', 'Viola cloud is full right now. Files over 100 MB have to wait. Please try again later.');
        $this->part((string) Str::uuid(), 'x', 0, $large)->assertUnprocessable();
        $this->part((string) Str::uuid(), 'x', 0, 1000)->assertOk(); $this->waiting(1000)->assertCreated(); $this->say(['text' => 'Hello'])->assertCreated();
        $this->assertSame(1, $this->notices());
        config(['services.chat_files.budget_gb' => 30]); $this->waiting($large)->assertCreated();
        config(['services.chat_files.budget_gb' => 0.05]); $this->waiting($large)->assertUnprocessable(); $this->assertSame(2, $this->notices());
    }

    public function test_an_upload_that_began_before_the_shelf_was_full_may_finish(): void
    {
        $this->vault('big'); $large = 101 * 1048576; $id = (string) Str::uuid();
        $this->part($id, 'x', 0, $large)->assertOk(); config(['services.chat_files.budget_gb' => 0.05]);
        $this->part($id, 'y', self::PART, $large)->assertOk();
    }

    // Commands

    public function test_the_files_of_before_are_copied_and_nothing_is_deleted(): void
    {
        $one = $this->sent('one'); $two = $this->sent('two'); $this->vault();
        $lost = $this->sent('lost'); Storage::disk('local')->delete("chats/{$lost['folder']}/file");
        $this->artisan('chat-files:copy-old')->assertFailed(); // one is not on the shelf
        foreach ([$one, $two] as $each) { $this->assertSame('checked', $this->row($each['folder'])->status); $this->assertTrue(Storage::disk('local')->exists("chats/{$each['folder']}/file")); }
        $calls = count($this->asked('put')); Artisan::call('chat-files:copy-old'); $this->assertCount($calls, $this->asked('put'));
    }

    public function test_everything_can_be_brought_back(): void
    {
        $this->vault('copy', 'clear'); $one = $this->sent('0123456789'); $two = $this->sent('abc'); $this->work(); $this->away($one['folder']); $this->away($two['folder']);
        $this->artisan('chat-files:bring-back')->assertFailed(); // they would leave again
        config(['services.chat_files.clear' => false, 'services.chat_files.budget_gb' => 5 / 1073741824]);
        $this->artisan('chat-files:bring-back')->assertFailed(); $this->assertSame([], $this->asked('get'));
        config(['services.chat_files.budget_gb' => 30]); DB::table('workspace_chat_vault')->where('folder', $two['folder'])->update(['sha256' => str_repeat('0', 64)]);
        $this->artisan('chat-files:bring-back')->assertFailed();
        $this->assertSame('0123456789', Storage::disk('local')->get("chats/{$one['folder']}/file")); $this->assertFalse(Storage::disk('local')->exists("chats/{$two['folder']}/file"));
        DB::table('workspace_chat_vault')->where('folder', $two['folder'])->update(['sha256' => hash('sha256', 'abc')]);
        $this->artisan('chat-files:bring-back')->assertSuccessful(); $this->assertSame('abc', Storage::disk('local')->get("chats/{$two['folder']}/file"));
    }

    public function test_the_report_counts_and_names_nothing(): void
    {
        $this->vault('copy'); $one = $this->sent('0123456789', 'secret-name.txt'); $this->pretend(['put' => ['exit' => 5]]); $this->work();
        $this->assertSame(0, Artisan::call('chat-files:report')); $words = Artisan::output();
        $this->assertStringContainsString('failed', $words); $this->assertStringContainsString('Pretended', $words);
        foreach (['secret-name', $one['folder'], $this->home, 'Sara'] as $private) $this->assertStringNotContainsString($private, $words);
    }

    public function test_the_worker_comes_every_minute_and_lets_go_of_the_lock_of_the_host(): void
    {
        $event = collect(app(\Illuminate\Console\Scheduling\Schedule::class)->events())->first(fn ($one) => str_contains((string) $one->command, 'chat-files:work'));
        $this->assertNotNull($event); $this->assertFalse($event->filtersPass(app())); $this->vault(); $this->assertTrue($event->filtersPass(app())); $this->assertStringStartsWith('exec 3>&-', $event->command); $this->assertTrue($event->runInBackground); $this->assertSame('* * * * *', $event->expression);
    }
}
