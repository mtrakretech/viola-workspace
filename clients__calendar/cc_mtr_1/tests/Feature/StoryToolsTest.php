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
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;
use Tests\TestCase;

/** Stickers, drawing, mentions, sound, notices and "Add to your story". */
class StoryToolsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin; private User $staff; private User $viewer; private User $friend; private User $client;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Cache::store('file')->flush();
        [$this->admin, $this->staff, $this->viewer, $this->friend, $this->client] = array_map(fn ($slug) => $this->person($slug), ['super-admin', 'designer', 'manager', 'production-team', 'client']);
        $this->actingAs($this->admin)->postJson('/workspace/stories/settings/preset', ['preset' => 'team'])->assertOk();
    }

    private function person(string $slug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => ucfirst($slug)]));
        return $user->fresh();
    }

    private function at(array $sticker): array
    {
        return $sticker + ['x' => 50, 'y' => 40.55, 'size' => 30, 'turn' => 0];
    }

    private function text(array $extras = [], array $more = [])
    {
        return $this->actingAs($this->staff)->postJson('/workspace/stories', $more + ['kind' => 'text', 'caption' => 'Hello', 'extras' => $extras, 'hours' => 24, 'audience' => ['team' => true]]);
    }

    private function upload(string $kind, string $bytes): string
    {
        $id = (string) Str::uuid();
        $this->actingAs($this->staff)->post('/workspace/stories/upload', ['upload' => $id, 'kind' => $kind, 'offset' => 0, 'size' => strlen($bytes), 'file' => UploadedFile::fake()->createWithContent('p', $bytes)], ['Accept' => 'application/json'])->assertOk();
        return $id;
    }

    private function notices(User $user)
    {
        return DB::table('workspace_announcements as a')->join('workspace_announcement_recipients as r', 'r.announcement_id', '=', 'a.id')->where('r.user_id', $user->id)->orderBy('a.id')->get(['a.*']);
    }

    private function ffmpeg(array $arguments, string $extension): string
    {
        $tools = base_path('../../.local-runtime/video-tools');
        if (!is_executable($tools.'/ffmpeg')) $this->markTestSkipped('No video converter here.');
        config(['services.client_assets.video_tools' => realpath($tools)]);
        $file = tempnam(sys_get_temp_dir(), 'story').'.'.$extension;
        (new Process([$tools.'/ffmpeg', '-v', 'error', ...$arguments, '-y', $file]))->mustRun();
        $bytes = file_get_contents($file); unlink($file);
        return $bytes;
    }

    public function test_stickers_and_drawing_are_saved_and_unknown_things_refused(): void
    {
        $line = ['color' => '#FFFFFF', 'width' => 8, 'points' => [10, 10, 200, 300]];
        $id = $this->text(['stickers' => [$this->at(['type' => 'emoji', 'text' => '🔥', 'evil' => '<b>']), $this->at(['type' => 'time', 'text' => '19:30'])], 'lines' => [$line]], ['caption' => null])->assertCreated()->json('id');
        $extras = StoryAccess::feed($this->viewer)['people'][0]['stories'][0]['extras'];
        $this->assertSame(['type', 'x', 'y', 'size', 'turn', 'text'], array_keys($extras['stickers'][0]));
        $this->assertSame([10, 10, 200, 300], $extras['lines'][0]['points']);
        $this->assertSame('ready', Story::find($id)->status);

        foreach ([
            ['stickers' => [$this->at(['type' => 'script', 'text' => 'x'])]], ['stickers' => ['x']], ['stickers' => [['type' => 'emoji', 'text' => 'x']]],
            ['stickers' => array_fill(0, 21, $this->at(['type' => 'emoji', 'text' => 'x']))], ['stickers' => [$this->at(['type' => 'poll', 'text' => 'Q', 'options' => ['one']])]],
            ['lines' => [['color' => 'red', 'width' => 2, 'points' => [1, 2]]]], ['lines' => [['color' => '#ffffff', 'width' => 2, 'points' => [1, 'x']]]],
            ['lines' => array_fill(0, 300, ['color' => '#ffffff', 'width' => 2, 'points' => array_fill(0, 200, 500)])],
        ] as $bad) $this->text($bad)->assertUnprocessable();
        $this->text([], ['caption' => ' '])->assertUnprocessable();
    }

    public function test_a_mention_opens_one_story_and_notifies_once(): void
    {
        $only = ['audience' => ['users' => [$this->viewer->id]]];
        $this->actingAs($this->admin)->postJson('/workspace/stories/settings/rule', ['scope' => 'team', 'subject_id' => 0, 'permissions' => ['watch' => true, 'post' => true, 'share' => ['team', 'users']]])->assertOk();
        $hidden = $this->text([], $only)->assertCreated()->json('id');
        $id = $this->text(['stickers' => [$this->at(['type' => 'mention', 'user' => $this->friend->id, 'text' => 'fake name'])], 'tags' => [['user' => $this->friend->id, 'text' => 'x']]], $only)->assertCreated()->json('id');
        $this->assertSame([$id], array_column(StoryAccess::feed($this->friend)['people'][0]['stories'], 'id'));
        $seen = StoryAccess::feed($this->friend)['people'][0]['stories'][0];
        $this->assertTrue($seen['mentions_me']);
        $this->assertSame($this->friend->name, $seen['extras']['stickers'][0]['text']);
        $this->actingAs($this->friend)->postJson("/workspace/stories/$hidden/view", ['watched_ms' => 1, 'finished' => false])->assertNotFound();
        $this->assertCount(1, $this->notices($this->friend));
        $this->assertSame("/?story=$id", $this->notices($this->friend)[0]->action_url);
        $this->assertCount(0, $this->notices($this->viewer));

        // Hiding still wins, and clients or yourself can never be mentioned.
        Story::whereKey($id)->update(['hidden' => true]);
        $this->assertSame([], StoryAccess::feed($this->friend)['people']);
        foreach ([$this->client->id, $this->staff->id, 999999] as $wrong) $this->text(['stickers' => [$this->at(['type' => 'mention', 'user' => $wrong])]])->assertUnprocessable();
        $names = $this->getJson('/workspace/stories/people')->assertOk()->json('users.*.id');
        $this->assertEqualsCanonicalizing([$this->admin->id, $this->viewer->id, $this->friend->id], $names);
        $this->actingAs($this->client)->getJson('/workspace/stories/people')->assertForbidden();
    }

    public function test_votes_and_answers_count_once_and_only_the_poster_sees_them(): void
    {
        $id = $this->text(['stickers' => [$this->at(['type' => 'emoji', 'text' => '🔥']), $this->at(['type' => 'poll', 'text' => 'Lunch?', 'options' => ['Yes', 'No']]), $this->at(['type' => 'question', 'text' => 'Ask me'])]])->assertCreated()->json('id');
        $this->postJson("/workspace/stories/$id/answer", ['sticker' => 's1', 'choice' => 0])->assertForbidden();
        $this->actingAs($this->viewer);
        $this->postJson("/workspace/stories/$id/answer", ['sticker' => 's1', 'choice' => 2])->assertUnprocessable();
        $this->postJson("/workspace/stories/$id/answer", ['sticker' => 's0', 'choice' => 0])->assertUnprocessable();
        $this->postJson("/workspace/stories/$id/answer", ['sticker' => 's1', 'choice' => 1])->assertCreated();
        $this->postJson("/workspace/stories/$id/answer", ['sticker' => 's1', 'choice' => 0])->assertStatus(409);
        $this->postJson("/workspace/stories/$id/answer", ['sticker' => 's2', 'body' => 'secret answer'])->assertCreated();
        $this->assertSame(['s1' => 1, 's2' => true], (array) StoryAccess::feed($this->viewer)['people'][0]['stories'][0]['answers']);
        $this->getJson("/workspace/stories/$id/seen")->assertForbidden();
        $this->actingAs($this->admin)->getJson("/workspace/stories/$id/seen")->assertForbidden();
        $this->actingAs($this->staff)->getJson("/workspace/stories/$id/seen")->assertOk()->assertJsonPath('answers.0.choice', 1)->assertJsonPath('answers.1.body', 'secret answer');
        $this->assertSame(0, ActivityLog::where('metadata', 'like', '%secret answer%')->count());
    }

    public function test_the_poster_sees_who_watched_but_not_how_long_or_how_often(): void
    {
        $id = $this->text()->assertCreated()->json('id');
        $this->actingAs($this->viewer);
        foreach ([false, false] as $again) $this->postJson("/workspace/stories/$id/view", ['watched_ms' => 900, 'finished' => true, 'again' => $again])->assertOk();
        $this->postJson("/workspace/stories/$id/screenshot")->assertNotFound();
        $row = $this->actingAs($this->staff)->getJson("/workspace/stories/$id/seen")->assertOk()->json('viewers.0');
        $this->assertSame(['id', 'name', 'avatar', 'at', 'emoji'], array_keys($row));
    }

    public function test_opening_the_activity_marks_a_change_only_when_a_reply_is_new(): void
    {
        $id = $this->text()->assertCreated()->json('id');
        $this->actingAs($this->viewer)->postJson("/workspace/stories/$id/reply", ['body' => 'Nice'])->assertCreated();
        $this->actingAs($this->staff);
        $written = fn () => tap(0, function (&$count) use ($id) {
            \Illuminate\Support\Facades\DB::flushQueryLog(); \Illuminate\Support\Facades\DB::enableQueryLog();
            $this->getJson("/workspace/stories/$id/seen")->assertOk();
            $count = collect(\Illuminate\Support\Facades\DB::getQueryLog())->filter(fn ($query) => preg_match('/^update .story_replies/', $query['query']))->count();
        });
        $this->assertSame(1, $written());
        $this->assertSame(0, $written());
    }

    public function test_widgets_are_saved_and_wrong_ones_refused(): void
    {
        $until = now()->addDays(3)->utc()->format('Y-m-d\TH:i:s\Z');
        $id = $this->text(['stickers' => [
            $this->at(['type' => 'emoji', 'text' => '❤️', 'move' => 'beat']), $this->at(['type' => 'badge', 'text' => 'ON SET', 'look' => 2, 'move' => 'swing']),
            $this->at(['type' => 'place', 'text' => 'Erbil Citadel', 'lat' => 36.191234567, 'lng' => 44.0092]), $this->at(['type' => 'countdown', 'text' => 'Launch', 'until' => $until]),
            $this->at(['type' => 'date', 'text' => '2026-12-23']), $this->at(['type' => 'weather', 'text' => 'Erbil', 'temp' => 12, 'icon' => '☀️'])]])->assertCreated()->json('id');
        $saved = Story::find($id)->extras['stickers'];
        $this->assertSame(['beat', 'swing'], [$saved[0]['move'], $saved[1]['move']]);
        $this->assertSame([36.19123, 44.0092], [(float) $saved[2]['lat'], (float) $saved[2]['lng']]);
        $this->assertSame($until, $saved[3]['until']);
        foreach ([['type' => 'emoji', 'text' => '🔥', 'move' => 'explode'], ['type' => 'badge', 'text' => str_repeat('x', 25), 'look' => 0], ['type' => 'place', 'text' => 'No point'], ['type' => 'place', 'text' => 'x', 'lat' => '36', 'lng' => 44],
            ['type' => 'countdown', 'text' => 'x', 'until' => 'tomorrow'], ['type' => 'countdown', 'text' => 'x', 'until' => '2020-01-01T00:00:00Z'], ['type' => 'date', 'text' => '2026-02-31'], ['type' => 'weather', 'text' => 'Erbil', 'temp' => 'hot', 'icon' => 'x']] as $wrong)
            $this->text(['stickers' => [$this->at($wrong)]])->assertUnprocessable();
    }

    public function test_a_link_sticker_keeps_only_web_addresses(): void
    {
        $id = $this->text(['stickers' => [$this->at(['type' => 'link', 'text' => 'Our site', 'url' => 'https://violakrd.com/work?x=1#top'])]])->assertCreated()->json('id');
        $this->assertSame('https://violakrd.com/work?x=1#top', Story::find($id)->extras['stickers'][0]['url']);
        foreach (['javascript:alert(1)', 'data:text/html,x', 'https://', 'https://violakrd', "https://violakrd.com/a b", 'https://bank.com@evil.com', 'https://violakrd.com/'.str_repeat('x', 500), null] as $wrong)
            $this->text(['stickers' => [$this->at(['type' => 'link', 'text' => 'x', 'url' => $wrong])]])->assertUnprocessable();
    }

    public function test_places_are_found_once_and_kept(): void
    {
        \Illuminate\Support\Facades\Http::fake(['nominatim.openstreetmap.org/search*' => \Illuminate\Support\Facades\Http::response([['lat' => '36.1912', 'lon' => '44.0092', 'name' => 'Erbil Citadel', 'display_name' => 'Erbil Citadel, Erbil, Iraq'], ['broken' => true]]),
            'nominatim.openstreetmap.org/reverse*' => \Illuminate\Support\Facades\Http::response(['lat' => '36.2', 'lon' => '44.1', 'name' => '', 'display_name' => 'Gulan Street, Erbil'])]);
        $this->actingAs($this->client)->getJson('/workspace/stories/places?q=citadel')->assertForbidden();
        $this->actingAs($this->staff)->getJson('/workspace/stories/places')->assertUnprocessable();
        foreach (['citadel', '  Citadel '] as $words) $this->getJson('/workspace/stories/places?q='.urlencode($words))->assertOk()->assertJsonCount(1, 'places')->assertJsonPath('places.0.name', 'Erbil Citadel');
        $this->getJson('/workspace/stories/places?lat=36.2&lng=44.1')->assertOk()->assertJsonPath('places.0.name', 'Gulan Street');
        \Illuminate\Support\Facades\Http::assertSentCount(2);
        \Illuminate\Support\Facades\Http::assertSent(fn ($request) => $request->hasHeader('User-Agent', 'StoryPlaces/1.0'));
    }

    public function test_free_songs_are_found_saved_named_and_played(): void
    {
        $bytes = $this->tone();
        $song = fn (string $title, array $more = []) => $more + ['id' => (string) Str::uuid(), 'title' => $title, 'creator' => 'Open Artist', 'duration' => 180000, 'license' => 'by', 'license_version' => '3.0', 'license_url' => 'https://creativecommons.org/licenses/by/3.0/',
            'url' => 'https://prod-1.storage.jamendo.com/?trackid=1', 'thumbnail' => 'https://api.openverse.org/v1/audio/x/thumb/', 'foreign_landing_url' => 'https://www.jamendo.com/track/1', 'genres' => ['pop'], 'mature' => false];
        \Illuminate\Support\Facades\Http::fake([
            'api.openverse.org/v1/audio/x/thumb/' => \Illuminate\Support\Facades\Http::response('jpg', 200, ['Content-Type' => 'image/jpeg']),
            'api.openverse.org/*' => \Illuminate\Support\Facades\Http::sequence()->push(['results' => [$song('Sunny day'), $song('No business', ['license' => 'by-nc']), $song('Elsewhere', ['url' => 'https://evil.test/a.mp3'])]])->push([], 429)->whenEmpty(\Illuminate\Support\Facades\Http::response([], 500)),
            '*.jamendo.com/*' => \Illuminate\Support\Facades\Http::response($bytes, 200, ['Content-Type' => 'audio/mpeg']),
        ]);
        $this->actingAs($this->client)->getJson('/workspace/stories/music?q=pop')->assertForbidden();
        $find = fn (string $query) => $this->actingAs($this->staff)->getJson('/workspace/stories/music?'.$query)->assertOk();
        $tracks = $find('online=1&q=Sunny')->assertJsonPath('limited', false)->json('tracks');
        $this->assertSame(['Sunny day'], array_column($tracks, 'title'));
        $find('online=1&q=sunny');
        \Illuminate\Support\Facades\Http::assertSentCount(1); // kept, not asked again
        $find('online=1&q=artist')->assertJsonPath('limited', true)->assertJsonCount(1, 'tracks'); // over the limit: own library
        $id = $tracks[0]['id'];

        $this->postJson("/workspace/stories/music/$id/favorite", ['saved' => true])->assertOk();
        $find('saved=1')->assertJsonCount(1, 'tracks')->assertJsonPath('tracks.0.saved', true);
        $this->actingAs($this->viewer)->getJson('/workspace/stories/music?saved=1')->assertOk()->assertJsonCount(0, 'tracks');
        $this->actingAs($this->staff)->get("/workspace/stories/music/$id/play")->assertRedirect('https://prod-1.storage.jamendo.com/?trackid=1');
        $this->postJson("/workspace/stories/music/$id/prepare")->assertOk();
        $this->get("/workspace/stories/music/$id/play")->assertOk()->assertHeader('Content-Type', 'audio/mpeg');
        $this->get("/workspace/stories/music/$id/cover")->assertOk();

        $story = $this->text([], ['sound' => ['track' => $id, 'start' => 1, 'seconds' => 5, 'volume' => 100, 'original' => 0]])->assertCreated()->json('id');
        $this->assertEqualsWithDelta(5000, Story::find($story)->duration_ms, 200);
        $this->assertSame('Open Artist', Story::find($story)->extras['song']['artist']);
        $this->assertTrue(\App\Support\StoryMusic::saved(\App\Models\StoryTrack::find($id)));
        $this->text([], ['sound' => ['track' => 999, 'start' => 0, 'volume' => 100, 'original' => 0]])->assertUnprocessable();
        $this->text(['song' => ['title' => 'Made up']])->assertCreated();
        $this->assertArrayNotHasKey('song', Story::latest('id')->first()->extras ?? []);
    }

    public function test_a_super_admin_adds_own_songs_and_everyone_can_use_them(): void
    {
        \Illuminate\Support\Facades\Http::fake(['*' => \Illuminate\Support\Facades\Http::response([], 500)]);
        $bytes = $this->tone();
        $send = function (User $user, string $bytes, array $more = []) {
            $id = (string) Str::uuid();
            $this->actingAs($user)->post('/workspace/stories/upload', ['upload' => $id, 'kind' => 'audio', 'offset' => 0, 'size' => strlen($bytes), 'file' => UploadedFile::fake()->createWithContent('p', $bytes)], ['Accept' => 'application/json'])->assertOk();
            return $this->post('/workspace/stories/music/own', $more + ['upload' => $id, 'title' => 'گۆرانی نموونە', 'artist' => 'Test Singer', 'list' => 'Kurdish', 'allowed' => '1'], ['Accept' => 'application/json']);
        };
        $send($this->staff, $bytes)->assertForbidden();
        $this->actingAs($this->staff)->getJson('/workspace/stories/music/own')->assertForbidden();
        $send($this->admin, $bytes, ['allowed' => '0'])->assertUnprocessable();
        $send($this->admin, 'not a song')->assertUnprocessable();
        $this->assertSame(0, \App\Models\StoryTrack::count());

        $song = $send($this->admin, $bytes, ['cover' => UploadedFile::fake()->image('cover.png', 300, 200)])->assertCreated()->assertJsonCount(1, 'songs')->json('songs.0');
        $id = $song['id'];
        $this->assertSame([12, 'Kurdish', 'Used with permission'], [$song['seconds'], $song['list'], $song['license']]);
        $this->assertStringEndsWith("/workspace/stories/music/$id/cover", $song['image']);
        // Only the two refused uploads are left; stories:prune takes them away.
        $this->assertCount(2, Storage::disk('local')->files('stories/uploads'));

        $this->actingAs($this->staff)->getJson('/workspace/stories/music?online=1&q=kurdish')->assertOk()->assertJsonPath('tracks.0.id', $id)->assertJsonPath('limited', false);
        $this->getJson('/workspace/stories/music?q='.urlencode('نموونە'))->assertJsonCount(1, 'tracks');
        \Illuminate\Support\Facades\Http::assertNothingSent();
        $this->get("/workspace/stories/music/$id/play")->assertOk()->assertHeader('Content-Type', 'audio/mp4');
        $this->assertSame([200, 200], array_slice(getimagesize($this->get("/workspace/stories/music/$id/cover")->assertOk()->baseResponse->getFile()->getPathname()), 0, 2));
        $this->assertNotEmpty($this->postJson("/workspace/stories/music/$id/prepare")->assertOk()->json('wave'));

        // Never cleaned away, also when nobody used it for months.
        touch(Storage::disk('local')->path("story-songs/$id.m4a"), now()->subDays(90)->timestamp);
        \App\Support\StoryMusic::prune();
        $story = $this->text([], ['sound' => ['track' => $id, 'start' => 1, 'seconds' => 5, 'volume' => 100, 'original' => 0]])->assertCreated()->json('id');
        $this->assertSame('Test Singer', Story::find($story)->extras['song']['artist']);

        $this->actingAs($this->staff)->postJson("/workspace/stories/music/$id/remove")->assertForbidden();
        $this->actingAs($this->admin)->postJson("/workspace/stories/music/$id/remove")->assertOk()->assertJsonCount(0, 'songs');
        $this->assertSame([], Storage::disk('local')->files('story-songs'));
        $this->assertTrue(Storage::disk('local')->exists(Story::find($story)->audio));
    }

    private function tone(): string
    {
        return $this->ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=12'], 'mp3');
    }

    public function test_notices_are_grouped_private_and_carry_no_words(): void
    {
        $id = $this->text()->assertCreated()->json('id');
        foreach ([[$this->viewer, '❤️'], [$this->viewer, null], [$this->viewer, '🔥'], [$this->friend, '❤️']] as [$user, $emoji]) $this->actingAs($user)->postJson("/workspace/stories/$id/react", ['emoji' => $emoji])->assertOk();
        $this->assertCount(1, $this->notices($this->staff));
        $this->assertStringContainsString('و 1 کەسی تر', $this->notices($this->staff)[0]->body);
        $this->travel(61)->minutes();
        $this->actingAs($this->admin)->postJson("/workspace/stories/$id/react", ['emoji' => '❤️'])->assertOk();
        $this->assertCount(2, $this->notices($this->staff));
        $this->actingAs($this->viewer)->postJson("/workspace/stories/$id/reply", ['body' => 'only for you'])->assertCreated();
        $last = $this->notices($this->staff)->last();
        $this->assertStringNotContainsString('only for you', $last->title.$last->body);
        $this->actingAs($this->admin)->getJson('/workspace/notifications/campaigns')->assertOk()->assertJsonCount(0, 'items');
        $this->getJson('/workspace/notifications/campaigns?id='.$last->id)->assertNotFound();
    }

    public function test_a_mentioned_person_can_add_the_story_and_it_goes_with_the_original(): void
    {
        $image = UploadedFile::fake()->image('a.jpg', 400, 700); $fake = file_get_contents($image->getPathname());
        $id = $this->text(['stickers' => [$this->at(['type' => 'mention', 'user' => $this->friend->id]), $this->at(['type' => 'poll', 'text' => '', 'options' => ['A', 'B']])]], ['kind' => 'photo', 'upload' => $this->upload('photo', $fake)])->assertCreated()->json('id');
        $this->actingAs($this->viewer)->postJson("/workspace/stories/$id/share")->assertForbidden();
        $copy = $this->actingAs($this->friend)->postJson("/workspace/stories/$id/share")->assertCreated()->json('id');
        $this->postJson("/workspace/stories/$id/share")->assertUnprocessable();
        $story = Story::find($copy);
        $this->assertSame(['team' => true, 'clients' => false, 'roles' => [], 'users' => []], $story->audience);
        $this->assertSame($this->staff->name, $story->extras['from']['name']);
        $this->assertSame(['mention'], array_column($story->extras['stickers'], 'type'));
        $this->get("/workspace/stories/$copy/media")->assertOk();
        $this->actingAs($this->staff)->postJson("/workspace/stories/$id/delete")->assertOk();
        $this->assertDatabaseCount('stories', 0);
        $this->assertSame([], Storage::disk('local')->allFiles('stories'));
    }

    public function test_a_clip_can_last_30_seconds_and_a_song_has_a_wave(): void
    {
        $tone = $this->ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=40'], 'mp3');
        $id = $this->text([], ['sound' => ['upload' => $this->upload('audio', $tone), 'start' => 3, 'seconds' => 60, 'volume' => 100, 'original' => 0]])->assertCreated()->json('id');
        $this->assertEqualsWithDelta(30000, Story::find($id)->duration_ms, 150);

        $file = tempnam(sys_get_temp_dir(), 'wave'); file_put_contents($file, $tone);
        $wave = StoryMedia::wave($file); unlink($file);
        $this->assertEqualsWithDelta(80, count($wave), 2);
        $this->assertSame(100, max($wave));
    }

    public function test_sound_plays_beside_a_photo_and_is_mixed_into_a_video(): void
    {
        $tone = $this->ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=880:duration=20', '-metadata', 'title=hidden'], 'mp3');
        $sound = fn (array $more = []) => ['sound' => $more + ['upload' => $this->upload('audio', $tone), 'start' => 2, 'volume' => 80, 'original' => 50]];
        $id = $this->text([], $sound())->assertCreated()->json('id');
        $this->assertEqualsWithDelta(15000, Story::find($id)->duration_ms, 150);
        $this->actingAs($this->viewer)->get("/workspace/stories/$id/audio")->assertOk()->assertHeader('Content-Type', 'audio/mp4');
        $this->assertStringNotContainsString('hidden', Storage::disk('local')->get("stories/$id/audio.m4a"));
        $this->text([], $sound(['start' => 60]))->assertUnprocessable();
        $this->text([], $sound(['upload' => $this->upload('audio', "#EXTM3U\n/etc/passwd")]))->assertUnprocessable();
        $this->assertDatabaseCount('stories', 1);

        foreach ([[], ['-f', 'lavfi', '-i', 'sine=frequency=300:duration=1']] as $own) {
            $video = $this->ffmpeg(['-f', 'lavfi', '-i', 'testsrc=size=320x568:rate=10:duration=3', ...$own, '-c:v', 'libx264', '-pix_fmt', 'yuv420p'], 'mp4');
            $id = $this->text([], ['kind' => 'video', 'upload' => $this->upload('video', $video)] + $sound())->assertCreated()->json('id');
            $this->app->terminate();
            $story = Story::find($id);
            $this->assertSame('ready', $story->status);
            $this->assertNull($story->audio);
            $probe = StoryMedia::probe(Storage::disk('local')->path($story->media));
            $this->assertTrue($probe['sound']);
            $this->assertEqualsWithDelta(3000, $probe['duration_ms'], 150);
            $this->assertCount(2, Storage::disk('local')->files("stories/$id"));
        }
        // Only the three uploads of the refused posts wait here, for another try or stories:prune.
        $this->assertCount(3, Storage::disk('local')->files('stories/uploads'));
    }
}
