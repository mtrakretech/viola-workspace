<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\Story;
use App\Models\User;
use App\Support\StoryAccess;
use App\Support\StoryMedia;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class StoriesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin; private User $staff; private User $viewer;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->admin = $this->person('super-admin'); $this->staff = $this->person('designer'); $this->viewer = $this->person('manager');
        $this->actingAs($this->admin)->postJson('/workspace/stories/settings/preset', ['preset' => 'team'])->assertOk();
    }

    private function person(string $slug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => ucfirst($slug)]));
        return $user->fresh();
    }

    private function text(User $user, array $extra = [])
    {
        return $this->actingAs($user)->postJson('/workspace/stories', $extra + ['kind' => 'text', 'caption' => 'Hello', 'hours' => 6, 'audience' => ['team' => true]]);
    }

    private function photo(User $user): int
    {
        $id = (string) Str::uuid();
        $fake = UploadedFile::fake()->image('a.jpg', 2400, 1200);
        $bytes = file_get_contents($fake->getPathname());
        $half = intdiv(strlen($bytes), 2);
        $send = fn ($part, $offset) => $this->actingAs($user)->post('/workspace/stories/upload', ['upload' => $id, 'kind' => 'photo', 'offset' => $offset, 'size' => strlen($bytes), 'file' => UploadedFile::fake()->createWithContent('p', $part)], ['Accept' => 'application/json']);
        $send(substr($bytes, 0, $half), 0)->assertOk();
        $send(substr($bytes, 0, $half), 0)->assertOk(); // repeated after a lost answer
        $send('x', strlen($bytes) - 1)->assertStatus(409);
        $send(substr($bytes, $half), $half)->assertOk()->assertJsonPath('received', strlen($bytes));
        return $this->postJson('/workspace/stories', ['kind' => 'photo', 'upload' => $id, 'hours' => 24, 'audience' => ['team' => true]])->assertCreated()->json('id');
    }

    public function test_photo_is_resized_served_privately_and_kept_only_for_its_owner_after_expiry(): void
    {
        $id = $this->photo($this->staff);
        $story = Story::find($id);
        $this->assertSame([1920, 960], array_slice(getimagesize(Storage::disk('local')->path($story->media)), 0, 2));
        $this->assertSame([], Storage::disk('local')->files('stories/uploads'));
        $this->actingAs($this->viewer)->get("/workspace/stories/$id/media")->assertOk()->assertHeader('Content-Type', 'image/webp');
        $this->get("/workspace/stories/$id/media", ['Range' => 'bytes=0-9'])->assertStatus(206);
        // For the gateway: only the name of the file, and only for people who may watch.
        $this->get("/workspace/stories/$id/media", ['X-Viola-Story-File' => '1'])->assertOk()->assertHeader('X-Viola-Story-File', "stories/$id/media.webp")->assertContent('');
        $this->flushHeaders();
        $this->travel(25)->hours();
        $this->get("/workspace/stories/$id/media")->assertNotFound();
        $this->assertSame([], StoryAccess::feed($this->viewer)['people']);
        $this->artisan('stories:prune')->assertSuccessful();
        $this->assertTrue(Storage::disk('local')->exists("stories/$id"));

        // The archive: for the person who posted and nobody else, super admins included.
        $this->actingAs($this->staff)->getJson('/workspace/stories/archive')->assertOk()->assertJsonPath('stories.0.id', $id)->assertJsonPath('more', false);
        $this->getJson('/workspace/stories/archive?month='.now()->subHours(25)->format('Y-m'))->assertJsonCount(1, 'stories');
        $this->getJson("/workspace/stories/archive?before=$id")->assertJsonCount(0, 'stories');
        $this->getJson('/workspace/stories/archive?month=2020-01')->assertJsonCount(0, 'stories');
        $this->get("/workspace/stories/$id/media")->assertOk();
        $this->getJson("/workspace/stories/$id/seen")->assertOk();
        $this->postJson("/workspace/stories/$id", ['hours' => 24])->assertUnprocessable();
        foreach ([$this->admin, $this->viewer] as $other) {
            $this->actingAs($other)->getJson('/workspace/stories/archive')->assertOk()->assertJsonCount(0, 'stories');
            foreach (['media', 'poster', 'seen'] as $part) $this->getJson("/workspace/stories/$id/$part")->assertNotFound();
            foreach (['delete', 'repost', 'view'] as $action) $this->postJson("/workspace/stories/$id/$action", ['watched_ms' => 1, 'finished' => true])->assertNotFound();
        }

        // Shared again it is a new story with its own files, so deleting the old one leaves it alone.
        $new = $this->actingAs($this->staff)->postJson("/workspace/stories/$id/repost")->assertCreated()->json('id');
        $this->postJson("/workspace/stories/$new/repost")->assertForbidden(); // still on Home
        $this->assertCount(1, StoryAccess::feed($this->viewer->fresh())['people']);
        $this->postJson("/workspace/stories/$id/delete")->assertOk();
        $this->assertFalse(Storage::disk('local')->exists("stories/$id"));
        $this->actingAs($this->viewer)->get("/workspace/stories/$new/media")->assertOk();

        // After a week in the archive it is gone, files too.
        $week = $this->photo($this->staff);
        $this->travel(24 * 8 - 1)->hours();
        $this->artisan('stories:prune')->assertSuccessful();
        $this->actingAs($this->staff)->get("/workspace/stories/$week/media")->assertOk();
        $this->travel(2)->hours();
        $this->getJson('/workspace/stories/archive')->assertJsonCount(0, 'stories');
        $this->getJson("/workspace/stories/$week/media")->assertNotFound();
        $this->artisan('stories:prune')->assertSuccessful();
        $this->assertDatabaseMissing('stories', ['id' => $week]);
        $this->assertFalse(Storage::disk('local')->exists("stories/$week"));

        // One that never became ready is removed after its time.
        $new = $this->photo($this->staff);
        Story::whereKey($new)->update(['status' => 'failed']);
        $this->travel(25)->hours();
        $this->artisan('stories:prune')->assertSuccessful();
        $this->assertDatabaseCount('stories', 0);
    }

    public function test_story_files_watching_and_replies_stay_out_of_the_activity_log(): void
    {
        $id = $this->photo($this->staff);
        $this->actingAs($this->viewer)->postJson("/workspace/stories/$id/reply", ['body' => 'very private words'])->assertCreated();
        $this->postJson("/workspace/stories/$id/reply", ['body' => str_repeat('very private words', 100)])->assertUnprocessable();
        $this->postJson("/workspace/stories/$id/view", ['watched_ms' => 900, 'finished' => true])->assertOk();
        $this->actingAs($this->staff)->postJson("/workspace/stories/$id/delete")->assertOk();
        $this->assertFalse(Storage::disk('local')->exists('activity-archive'));
        $this->assertSame(0, ActivityLog::where('metadata', 'like', '%very private%')->count());
        $this->assertTrue(ActivityLog::where('category', 'stories')->exists());
        $this->assertFalse(Storage::disk('local')->exists("stories/$id"));
        $this->assertDatabaseCount('story_replies', 0);
    }

    public function test_watching_on_after_the_app_was_in_the_background_is_one_viewing(): void
    {
        $id = $this->text($this->staff)->assertCreated()->json('id');
        $this->actingAs($this->viewer)->postJson("/workspace/stories/$id/view", ['watched_ms' => 900, 'finished' => false])->assertOk();
        $this->postJson("/workspace/stories/$id/view", ['watched_ms' => 600, 'finished' => true, 'again' => true])->assertOk();
        $this->assertDatabaseHas('story_views', ['story_id' => $id, 'watched_ms' => 1500, 'plays' => 1, 'finished' => true]);
    }

    public function test_seen_list_watch_time_emoji_and_replies(): void
    {
        $id = $this->text($this->staff)->assertCreated()->json('id');
        $this->actingAs($this->viewer)->postJson("/workspace/stories/$id/view", ['watched_ms' => 2000, 'finished' => false])->assertOk();
        $this->postJson("/workspace/stories/$id/view", ['watched_ms' => 4000, 'finished' => true])->assertOk();
        $this->postJson("/workspace/stories/$id/react", ['emoji' => '🔥'])->assertOk();
        $this->postJson("/workspace/stories/$id/react", ['emoji' => 'nope'])->assertUnprocessable();
        $this->postJson("/workspace/stories/$id/reply", ['body' => 'Nice'])->assertCreated();
        $this->getJson("/workspace/stories/$id/seen")->assertForbidden();
        $this->assertTrue(StoryAccess::feed($this->viewer)['people'][0]['stories'][0]['seen']);
        $this->assertArrayNotHasKey('views', StoryAccess::feed($this->viewer)['people'][0]['stories'][0]);
        $this->assertSame(1, StoryAccess::feed($this->staff)['people'][0]['stories'][0]['unread']);

        // Who watched is private to the poster, super admins included.
        $this->actingAs($this->admin)->getJson("/workspace/stories/$id/seen")->assertForbidden();
        $forAdmin = StoryAccess::feed($this->admin)['people'][0]['stories'][0];
        $this->assertFalse($forAdmin['can_see_viewers']);
        $this->assertArrayNotHasKey('views', $forAdmin);
        $this->assertSame(1, StoryAccess::feed($this->staff)['people'][0]['stories'][0]['unread']);
        $this->actingAs($this->staff)->getJson("/workspace/stories/$id/seen")->assertOk()->assertJsonPath('viewers.0.emoji', '🔥')->assertJsonPath('replies.0.body', 'Nice');
        $this->assertSame(0, StoryAccess::feed($this->staff)['people'][0]['stories'][0]['unread']);
        $this->postJson("/workspace/stories/$id/reply", ['body' => 'me'])->assertForbidden();
    }

    public function test_own_viewing_takes_the_colour_off_but_is_never_counted(): void
    {
        $id = $this->text($this->staff)->assertCreated()->json('id');
        $mine = fn () => StoryAccess::feed($this->staff)['people'][0]['stories'][0];
        $this->assertFalse($mine()['seen']);
        $this->postJson("/workspace/stories/$id/view", ['watched_ms' => 900, 'finished' => true])->assertOk();
        $this->assertTrue($mine()['seen']);
        $this->assertSame(0, $mine()['views']);
        $this->getJson("/workspace/stories/$id/seen")->assertOk()->assertJsonCount(0, 'viewers');
    }

    public function test_time_daily_limit_and_audience_follow_the_rules(): void
    {
        $this->text($this->staff, ['hours' => 7])->assertUnprocessable();
        $this->text($this->staff, ['audience' => ['clients' => true]])->assertUnprocessable();
        $this->text($this->admin, ['hours' => 7])->assertCreated();
        $this->text($this->admin, ['hours' => 169])->assertUnprocessable();
        $this->text($this->person('client'))->assertForbidden();
        $this->actingAs($this->admin)->postJson('/workspace/stories/settings/rule', ['scope' => 'user', 'subject_id' => $this->staff->id, 'permissions' => ['per_day' => 1, 'custom_hours' => true, 'photo' => false]])->assertOk();
        $id = $this->text($this->staff, ['hours' => 7])->assertCreated()->json('id');
        $this->text($this->staff)->assertUnprocessable();
        $this->postJson('/workspace/stories/upload', ['upload' => (string) Str::uuid(), 'kind' => 'photo', 'offset' => 0, 'size' => 1, 'file' => UploadedFile::fake()->createWithContent('p', 'x')])->assertForbidden();
        $this->postJson("/workspace/stories/$id", ['caption' => 'Edited', 'hours' => 10])->assertOk();
        $this->assertEqualsWithDelta(10 * 3600, now()->diffInSeconds(Story::find($id)->expires_at), 5);
    }

    public function test_only_owner_admin_or_a_granted_person_can_manage(): void
    {
        $id = $this->text($this->staff)->json('id');
        $this->actingAs($this->viewer)->postJson("/workspace/stories/$id", ['hidden' => true])->assertForbidden();
        $this->postJson("/workspace/stories/$id/delete")->assertForbidden();
        $this->actingAs($this->admin)->postJson('/workspace/stories/settings/rule', ['scope' => 'user', 'subject_id' => $this->viewer->id, 'permissions' => ['manage' => true]])->assertOk();
        $this->postJson("/workspace/stories/$id", ['hidden' => true])->assertOk();
        $this->assertSame([], StoryAccess::feed($this->person('designer'))['people']);
        $this->assertCount(1, StoryAccess::feed($this->staff)['people']);
        $this->actingAs($this->admin)->postJson("/workspace/stories/$id", ['hidden' => false])->assertOk();
        $this->actingAs($this->viewer)->postJson("/workspace/stories/$id/delete")->assertOk();
    }

    public function test_iphone_video_is_converted_and_loses_its_location(): void
    {
        $tools = base_path('../../.local-runtime/video-tools');
        if (!is_executable($tools.'/ffmpeg')) $this->markTestSkipped('No video converter here.');
        config(['services.client_assets.video_tools' => realpath($tools)]);
        $make = function (string $codec, int $seconds) use ($tools) {
            $file = tempnam(sys_get_temp_dir(), 'story').'.mov';
            (new \Symfony\Component\Process\Process([$tools.'/ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', "testsrc=size=320x568:rate=10:duration=$seconds", '-c:v', $codec, '-pix_fmt', 'yuv420p', '-metadata', 'location=+36.19+44.01/', '-movflags', 'use_metadata_tags', '-y', $file]))->mustRun();
            return $file;
        };
        $post = function (string $file) {
            $id = (string) Str::uuid(); $bytes = file_get_contents($file); unlink($file);
            $this->actingAs($this->staff)->postJson('/workspace/stories/upload', ['upload' => $id, 'kind' => 'video', 'offset' => 0, 'size' => strlen($bytes), 'file' => UploadedFile::fake()->createWithContent('p', $bytes)])->assertOk();
            return $this->postJson('/workspace/stories', ['kind' => 'video', 'upload' => $id, 'hours' => 6, 'audience' => ['team' => true]]);
        };
        foreach (['libx265', 'libx264'] as $codec) {
            $id = $post($make($codec, 2))->assertCreated()->json('id');
            $this->app->terminate();
            $story = Story::find($id);
            $this->assertSame('ready', $story->status);
            $full = Storage::disk('local')->path($story->media);
            $this->assertStringNotContainsString('+36.19', file_get_contents($full));
            $this->assertTrue(StoryMedia::probe($full)['copy']); // H.264 now, plays everywhere
            $this->assertCount(2, Storage::disk('local')->files("stories/$id"));
        }
        // A heavy phone video that would play as it is still becomes smaller, for slow connections.
        $heavy = tempnam(sys_get_temp_dir(), 'story').'.mp4';
        (new \Symfony\Component\Process\Process([$tools.'/ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=720x1280:rate=30:duration=2', '-vf', 'noise=alls=60:allf=t', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '12M', '-maxrate', '12M', '-bufsize', '6M', '-pix_fmt', 'yuv420p', '-y', $heavy]))->mustRun();
        $before = filesize($heavy); $this->assertFalse(StoryMedia::probe($heavy)['copy']);
        $light = $post($heavy)->assertCreated()->json('id'); $this->app->terminate();
        $this->assertLessThan($before / 2, Storage::disk('local')->size(Story::find($light)->media));
        // Made larger in the editor: only the chosen part stays, and nonsense is refused.
        $postPart = function (string $file, array $crop) {
            $id = (string) Str::uuid(); $bytes = file_get_contents($file); unlink($file);
            $this->actingAs($this->staff)->postJson('/workspace/stories/upload', ['upload' => $id, 'kind' => 'video', 'offset' => 0, 'size' => strlen($bytes), 'file' => UploadedFile::fake()->createWithContent('p', $bytes)])->assertOk();
            return $this->postJson('/workspace/stories', ['kind' => 'video', 'upload' => $id, 'hours' => 6, 'audience' => ['team' => true], 'crop' => $crop]);
        };
        $postPart($make('libx264', 1), ['x' => 0, 'y' => 0, 'w' => 7, 'h' => 1])->assertUnprocessable();
        $part = $postPart($make('libx264', 1), ['x' => .5, 'y' => .5, 'w' => .5001, 'h' => .5001])->assertCreated()->json('id');
        $this->app->terminate();
        $this->assertSame('ready', Story::find($part)->status);
        [$width, $height] = getimagesize(Storage::disk('local')->path("stories/$part/poster.jpg"));
        $this->assertSame([160, 284], [$width, $height]);
        // Saved with its stickers: a full 9:16 video with the picture on top.
        $image = imagecreatetruecolor(1080, 1920); imagealphablending($image, false); imagesavealpha($image, true); imagefill($image, 0, 0, imagecolorallocatealpha($image, 0, 0, 0, 127));
        imagefilledrectangle($image, 0, 0, 1080, 200, imagecolorallocatealpha($image, 255, 0, 0, 0)); ob_start(); imagepng($image); $png = ob_get_clean();
        $overlay = fn (?string $bytes = null) => ['overlay' => UploadedFile::fake()->createWithContent('o.png', $bytes ?? $png)];
        // Not for people who cannot watch it.
        $client = $this->person('client');
        $this->actingAs($client)->post("/workspace/stories/$id/film", $overlay(), ['Accept' => 'application/json'])->assertNotFound();
        $this->actingAs($client)->getJson("/workspace/stories/$id/film")->assertNotFound();
        // Somebody else who can watch it gets a copy of their own.
        $this->actingAs($this->viewer)->post("/workspace/stories/$id/film", $overlay(), ['Accept' => 'application/json'])->assertStatus(202);
        $this->app->terminate();
        $this->getJson("/workspace/stories/$id/film")->assertOk();
        $this->assertFileExists(Storage::disk('local')->path("stories/$id/film-{$this->viewer->id}.mp4"));
        $this->actingAs($this->staff)->getJson("/workspace/stories/$id/film")->assertUnprocessable();
        $this->post("/workspace/stories/$id/film", $overlay('no picture'), ['Accept' => 'application/json'])->assertUnprocessable();
        $this->post("/workspace/stories/$id/film", $overlay(), ['Accept' => 'application/json'])->assertStatus(202);
        $this->app->terminate();
        \Illuminate\Support\Facades\Cache::put("story-film:$id:{$this->staff->id}", 'making', 60); \Illuminate\Support\Facades\Cache::put('story-film-busy:'.$this->staff->id, $id, 60);
        $this->getJson("/workspace/stories/$id/film")->assertStatus(202);
        $this->post("/workspace/stories/$id/film", $overlay(), ['Accept' => 'application/json'])->assertStatus(409);
        \Illuminate\Support\Facades\Cache::put("story-film:$id:{$this->staff->id}", 'ready', 60);
        $this->getJson("/workspace/stories/$id/film")->assertOk()->assertHeader('Content-Type', 'video/mp4');
        $film = Storage::disk('local')->path("stories/$id/film-{$this->staff->id}.mp4"); $frame = tempnam(sys_get_temp_dir(), 'film').'.png';
        (new \Symfony\Component\Process\Process([$tools.'/ffmpeg', '-v', 'error', '-i', $film, '-frames:v', '1', '-y', $frame]))->mustRun();
        $shown = imagecreatefrompng($frame); unlink($frame);
        $this->assertSame([1080, 1920], [imagesx($shown), imagesy($shown)]);
        $this->assertGreaterThan(200, (imagecolorat($shown, 540, 60) >> 16) & 255);
        $this->assertFileDoesNotExist(Storage::disk('local')->path("stories/$id/film-{$this->staff->id}.png"));
        touch($film, time() - 7200); StoryMedia::prune(); $this->assertFileDoesNotExist($film);
        $post($make('libx264', 63))->assertUnprocessable();
    }

    public function test_home_page_carries_the_stories(): void
    {
        $this->text($this->staff);
        $this->actingAs($this->viewer)->get('/dashboard')->assertInertia(fn ($page) => $page->has('stories.people', 1)->where('stories.people.0.id', $this->staff->id));
    }

    public function test_the_team_is_told_about_stories_once(): void
    {
        $client = $this->person('client');
        $this->artisan('stories:announce')->expectsOutputToContain('Not sent')->assertSuccessful();
        $this->artisan('stories:announce', ['--send' => true, '--from' => $this->staff->id])->assertFailed();
        $this->assertSame(0, \DB::table('workspace_announcements')->count());
        foreach ([1, 2] as $time) $this->artisan('stories:announce', ['--send' => true, '--from' => $this->admin->id])->assertSuccessful();
        $this->assertSame(1, \DB::table('workspace_announcements')->count());
        $told = \DB::table('workspace_announcement_recipients')->pluck('user_id');
        $this->assertTrue($told->contains($this->staff->id) && $told->contains($this->viewer->id) && !$told->contains($client->id));
    }

    public function test_a_new_story_wakes_the_phones_of_who_may_watch_and_they_fetch_it_with_their_ticket(): void
    {
        config(['queue.connections.workspace-push.driver' => 'sync']);
        $client = $this->person('client');
        $device = fn (User $user, string $endpoint) => DB::table('workspace_push_subscriptions')->insert(['user_id' => $user->id, 'endpoint_hash' => hash('sha256', $endpoint), 'subscription' => \Illuminate\Support\Facades\Crypt::encryptString(json_encode(['endpoint' => $endpoint])), 'created_at' => now(), 'updated_at' => now()]);
        $device($this->viewer, 'https://apns.violakrd.app/'.str_repeat('a', 64));
        $device($this->admin, 'https://fcm.violakrd.app/'.str_repeat('b', 150));
        $device($this->staff, 'https://apns.violakrd.app/'.str_repeat('c', 64)); // the poster
        $device($client, 'https://apns.violakrd.app/'.str_repeat('d', 64));
        $device($this->viewer, 'https://fcm.googleapis.com/fcm/send/browser');
        $sent = []; $fine = fn () => new \Minishlink\WebPush\MessageSentReport(new \GuzzleHttp\Psr7\Request('POST', 'https://example.test'), new \GuzzleHttp\Psr7\Response(200));
        $this->partialMock(\App\Services\WorkspaceApnsPush::class)->shouldReceive('wake')->andReturnUsing(function (string $endpoint, array $extra) use (&$sent, $fine) { $sent[basename($endpoint)[0]] = $extra['stories']; return $fine(); });
        $this->partialMock(\App\Services\WorkspaceFcmPush::class)->shouldReceive('data')->andReturnUsing(function (string $token, array $data, ?string $replaces, bool $urgent) use (&$sent, $fine) { $sent[$token[0]] = $data['stories']; $this->assertSame('reminder-logo', $data['kind']); $this->assertFalse($urgent); return $fine(); });

        $id = $this->photo($this->staff);
        ksort($sent);
        $this->assertSame(['a', 'b'], array_keys($sent));

        $this->app['auth']->forgetGuards(); $this->flushSession();
        $phone = ['X-Story-Ticket' => $sent['a']];
        $list = $this->getJson('/workspace/stories/ahead/phone', $phone)->assertOk()->assertJsonPath('person', $this->viewer->id)->json('files');
        $this->assertSame("stories/{$id}/media", $list[0]['path']);
        $this->get("/workspace/stories/ahead/{$id}/media", $phone)->assertOk()->assertHeader('Content-Type', $list[0]['type']);
        $this->get("/workspace/stories/ahead/{$id}/media", $phone + ['X-Viola-Story-File' => '1'])->assertOk()->assertHeader('X-Viola-Story-File', "stories/{$id}/".basename(Story::find($id)->media));
        $this->getJson("/workspace/stories/ahead/{$id}/media")->assertNotFound();
        $this->getJson('/workspace/stories/ahead/phone', ['X-Story-Ticket' => str_replace($this->viewer->id.'.', $this->admin->id.'.', $sent['a'])])->assertNotFound();
        $this->getJson("/workspace/stories/ahead/{$id}/media", ['X-Story-Ticket' => \App\Support\StoryAhead::ticket($client->id)])->assertNotFound();
        $this->viewer->update(['is_active' => false]);
        $this->getJson('/workspace/stories/ahead/phone', $phone)->assertNotFound();
        $this->viewer->update(['is_active' => true]);
        $this->travel(49)->hours();
        $this->getJson('/workspace/stories/ahead/phone', $phone)->assertNotFound();
    }
}
