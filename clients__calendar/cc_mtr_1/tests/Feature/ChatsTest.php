<?php

namespace Tests\Feature;

use App\Jobs\DeliverChatPush;
use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use App\Services\WorkspaceWebPush;
use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Minishlink\WebPush\MessageSentReport;
use Tests\TestCase;

class ChatsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin; private User $sara; private User $karo; private User $guest; private Client $client;
    /** @var list<array> what the phones were told */
    public array $rang = [];

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->client = Client::create(['name' => 'Rose', 'is_active' => true]);
        $this->admin = $this->person('super-admin', 'Admin'); $this->sara = $this->person('designer', 'Sara'); $this->karo = $this->person('designer', 'Karo');
        $this->guest = $this->person('client', 'Guest', $this->client->id);
    }

    private function person(string $role, string $name, ?int $client = null): User
    {
        $user = User::factory()->create(['is_active' => true, 'name' => $name, 'client_id' => $client]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => ucfirst($role)]));
        return $user->fresh();
    }

    private function chats(User $user): array { return $this->actingAs($user)->getJson('/workspace/chats')->assertOk()->json('chats'); }
    private function team(): string { return collect($this->chats($this->admin))->firstWhere('kind', 'team')['id']; }
    private function rose(): string { return collect($this->chats($this->admin))->firstWhere('kind', 'client')['id']; }
    private function one(User $user, string $chat): ?array { return collect($this->chats($user))->firstWhere('id', $chat); }

    private function group(array $people = [], array $rules = []): string
    {
        $id = (string) Str::uuid();
        $this->actingAs($this->sara)->postJson('/workspace/chats', ['id' => $id, 'name' => 'Shoot', 'people' => array_map(fn ($one) => $one->id, $people ?: [$this->karo])])->assertCreated();
        if ($rules) $this->patchJson("/workspace/chats/$id", ['rules' => $rules])->assertOk();
        return $id;
    }

    private function say(User $user, string $chat, string|array $what, ?string $id = null)
    {
        return $this->actingAs($user)->postJson("/workspace/chats/$chat/messages", (is_array($what) ? $what : ['text' => $what]) + ['id' => $id ?? (string) Str::uuid()]);
    }

    private function talk(User $user, string $chat, string $query = ''): array
    {
        return $this->actingAs($user)->getJson("/workspace/chats/$chat/messages$query")->assertOk()->json();
    }

    private function words(User $user, string $chat): array
    {
        return array_values(array_map(fn ($one) => $one['text'], array_filter($this->talk($user, $chat)['messages'], fn ($one) => $one['from'] !== null)));
    }

    private function file(User $user, string $name, string $bytes, int $offset = 0, ?int $size = null, ?string $id = null)
    {
        return $this->actingAs($user)->post('/workspace/chats/upload', ['upload' => $id ??= (string) Str::uuid(), 'offset' => $offset, 'size' => $size ?? strlen($bytes),
            'file' => UploadedFile::fake()->createWithContent($name, $bytes)], ['Accept' => 'application/json']);
    }

    // Who is where

    public function test_the_team_shares_one_chat_and_every_client_has_a_group_of_its_own(): void
    {
        $chats = $this->chats($this->admin);
        $this->assertSame(['client', 'team'], collect($chats)->pluck('kind')->sort()->values()->all());
        $this->assertSame('Rose', $this->one($this->admin, $this->rose())['name']);
        $team = $this->one($this->sara, $this->team());
        $this->assertEqualsCanonicalizing([$this->admin->id, $this->sara->id, $this->karo->id], array_column($team['people'], 'id'));
        $this->chats($this->admin);
        $this->assertDatabaseCount('workspace_chats', 2);
        $this->assertStringNotContainsString($this->sara->email, json_encode($chats));
    }

    public function test_only_members_find_or_read_a_client_group(): void
    {
        $rose = $this->rose();
        foreach ([$this->sara, $this->guest] as $other) {
            $this->assertNull($this->one($other, $rose));
            $this->actingAs($other)->getJson("/workspace/chats/$rose/messages")->assertNotFound();
            $this->say($other, $rose, 'Hello')->assertNotFound();
            $this->patchJson("/workspace/chats/$rose", ['muted' => true])->assertNotFound();
        }
    }

    public function test_viola_staff_and_managers_are_in_every_client_group(): void
    {
        $rose = $this->rose(); $this->say($this->admin, $rose, 'Before');
        $staff = $this->person('viola-staff', 'Staff'); $manager = $this->person('manager', 'Manager');
        $other = Client::create(['name' => 'Other', 'is_active' => true]);
        foreach ([$staff, $manager] as $one) {
            $this->assertCount(3, $this->chats($one)); // the team, Rose and the new client
            $this->assertSame('Before', $this->words($one, $rose)[0]);
            $this->assertSame($one === $staff ? 0 : 1, $this->one($one, $rose)['unread']); // nothing old is new, only the Hello below
            $this->assertSame('member', collect($this->one($one, $rose)['people'])->firstWhere('id', $one->id)['standing']);
            $this->say($one, $rose, ['text' => 'Hello', 'id' => (string) Str::uuid()])->assertCreated();
            $this->patchJson("/workspace/chats/$rose", ['about' => 'Mine'])->assertForbidden();
        }
        // The others of the team and the client come in only by hand, and an account with the client's role never by itself.
        $this->assertNull($this->one($this->sara, $rose)); $this->assertNull($this->one($this->guest, $rose));
        $both = $this->person('viola-staff', 'Both', $other->id); $both->roles()->attach(Role::where('slug', 'client')->value('id'));
        $this->assertSame([], $this->chats($both->fresh()));
        // They would be back at the next look, so taking one out is refused in words.
        $this->actingAs($this->admin)->deleteJson("/workspace/chats/$rose/people/{$staff->id}")->assertUnprocessable();
        $this->postJson("/workspace/chats/$rose/people", ['people' => [$this->sara->id]])->assertOk();
        $this->deleteJson("/workspace/chats/$rose/people/{$this->sara->id}")->assertOk();
    }

    public function test_a_client_never_reaches_the_team_chat_or_another_client(): void
    {
        $team = $this->team(); $rose = $this->rose();
        $other = Client::create(['name' => 'Other', 'is_active' => true]);
        $stranger = $this->person('client', 'Stranger', $other->id);
        $this->actingAs($this->admin)->postJson("/workspace/chats/$rose/people", ['people' => [$stranger->id]])->assertUnprocessable();
        $this->postJson("/workspace/chats/$rose/people", ['people' => [$this->guest->id]])->assertOk();
        $this->postJson("/workspace/chats/$team/people", ['people' => [$this->guest->id]])->assertUnprocessable();
        $this->assertSame([$rose], array_column($this->chats($this->guest), 'id'));
        $this->assertSame([], $this->actingAs($this->guest)->getJson('/workspace/chats')->json('people'));
        $this->postJson('/workspace/chats', ['id' => (string) Str::uuid(), 'name' => 'Mine', 'people' => [$this->sara->id]])->assertForbidden();
        // Somebody of the team who becomes a client loses the team's chats at once.
        $this->sara->roles()->sync([Role::where('slug', 'client')->value('id')]);
        $this->actingAs($this->sara->fresh())->getJson("/workspace/chats/$team/messages")->assertNotFound();
        $this->assertSame([], $this->chats($this->sara->fresh()));
    }

    public function test_an_account_that_was_switched_off_is_out(): void
    {
        $team = $this->team();
        $this->karo->update(['is_active' => false]);
        $this->assertNotContains($this->karo->id, array_column($this->one($this->admin, $team)['people'], 'id'));
        $this->assertNotSame(200, $this->actingAs($this->karo->fresh())->getJson("/workspace/chats/$team/messages")->status());
    }

    public function test_a_group_is_made_once_and_only_from_the_team(): void
    {
        $id = $this->group();
        $this->actingAs($this->sara)->postJson('/workspace/chats', ['id' => $id, 'name' => 'Again', 'people' => [$this->karo->id]])->assertSuccessful();
        $this->assertSame('Shoot', $this->one($this->karo, $id)['name']);
        $this->assertSame('owner', collect($this->one($this->karo, $id)['people'])->firstWhere('id', $this->sara->id)['standing']);
        $this->actingAs($this->karo)->postJson('/workspace/chats', ['id' => $id, 'name' => 'Stolen', 'people' => []])->assertConflict();
        $this->actingAs($this->sara)->postJson('/workspace/chats', ['id' => (string) Str::uuid(), 'name' => 'X', 'people' => [$this->guest->id]])->assertUnprocessable();
    }

    // Messages

    public function test_a_message_that_arrives_twice_stands_there_once(): void
    {
        $team = $this->team(); $id = (string) Str::uuid();
        $this->say($this->sara, $team, 'Hello', $id)->assertCreated()->assertJsonPath('message.id', $id);
        $this->say($this->sara, $team, 'Hello', $id)->assertOk();
        $this->say($this->karo, $team, 'Mine', $id)->assertConflict();
        $this->assertSame(['Hello'], $this->words($this->karo, $team));
    }

    public function test_an_empty_message_is_refused(): void
    {
        $this->say($this->sara, $this->team(), "  \n ")->assertUnprocessable();
    }

    public function test_unread_messages_are_counted_until_they_are_read_and_the_sender_sees_by_whom(): void
    {
        $team = $this->team();
        $first = $this->say($this->sara, $team, 'One')->json('message.id'); $last = $this->say($this->sara, $team, 'Two')->json('message.id');
        $this->assertSame(2, $this->one($this->karo, $team)['unread']);
        $this->assertSame(0, $this->one($this->sara, $team)['unread']);
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team, 'upTo' => $first]]])->assertOk();
        $this->assertSame(1, $this->one($this->karo, $team)['unread']);
        $seen = $this->talk($this->sara, $team)['seen'];
        $this->assertSame([$this->karo->id], array_keys($seen[$first])); $this->assertArrayNotHasKey($last, $seen);
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team]]])->assertOk();
        $this->assertSame(0, $this->one($this->karo, $team)['unread']);
        // Reading an older one again does not go back.
        $this->postJson('/workspace/chats/read', ['chats' => [['id' => $team, 'upTo' => $first]]])->assertOk();
        $this->assertSame(0, $this->one($this->karo, $team)['unread']);
        $this->assertSame([], $this->talk($this->karo, $team)['seen']);
    }

    public function test_everybody_sees_how_far_each_person_has_read(): void
    {
        $team = $this->team();
        $first = $this->say($this->sara, $team, 'One')->json('message.id'); $last = $this->say($this->sara, $team, 'Two')->json('message.id');
        // Whoever has opened nothing yet stands nowhere.
        $this->assertSame([], $this->talk($this->sara, $team)['places']);
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team, 'upTo' => $first]]])->assertOk();
        $this->assertSame([['person' => $this->karo->id, 'message' => $first]], $this->talk($this->sara, $team)['places']);
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team]]])->assertOk();
        $this->assertSame([['person' => $this->karo->id, 'message' => $last]], $this->talk($this->sara, $team)['places']);
        // One's own place is not told, and a deleted message gives its people to the one before.
        $this->assertSame([], $this->talk($this->karo, $team)['places']);
        $this->actingAs($this->sara)->postJson("/workspace/chats/$team/messages/delete", ['ids' => [$last]])->assertOk();
        $this->assertSame([['person' => $this->karo->id, 'message' => $first]], $this->talk($this->sara, $team)['places']);
    }

    public function test_older_messages_come_in_parts_and_changes_alone(): void
    {
        $team = $this->team();
        foreach (range(1, 65) as $number) $ids[] = $this->say($this->sara, $team, "M$number")->json('message.id');
        $this->assertCount(65, $this->talk($this->karo, $team)['messages']); // whatever is unread comes at once
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team]]])->assertOk();
        $page = $this->talk($this->karo, $team);
        $this->assertTrue($page['more']); $this->assertSame('M65', end($page['messages'])['text']);
        $older = $this->talk($this->karo, $team, '?before='.$page['messages'][0]['seq']);
        $this->assertFalse($older['more']);
        $this->assertCount(65, array_filter([...$older['messages'], ...$page['messages']], fn ($one) => $one['from'] !== null));
        $since = '?since='.$page['revision'];
        $this->assertSame([], $this->talk($this->karo, $team, $since)['messages']);
        $this->actingAs($this->sara)->patchJson("/workspace/chats/$team/messages/{$ids[0]}", ['text' => 'New'])->assertOk();
        $this->postJson("/workspace/chats/$team/messages/delete", ['ids' => [$ids[1]]])->assertOk();
        $news = $this->talk($this->karo, $team, $since);
        $this->assertSame(['New'], array_column($news['messages'], 'text')); $this->assertTrue($news['messages'][0]['isEdited']);
        $this->assertSame([$ids[1]], $news['gone']);
    }

    public function test_only_its_writer_edits_a_message_and_a_deleted_one_leaves_no_words_behind(): void
    {
        $team = $this->team(); $id = $this->say($this->sara, $team, 'Secret word')->json('message.id');
        $this->actingAs($this->karo)->patchJson("/workspace/chats/$team/messages/$id", ['text' => 'x'])->assertForbidden();
        $this->postJson("/workspace/chats/$team/messages/delete", ['ids' => [$id]])->assertForbidden();
        $this->actingAs($this->admin)->patchJson("/workspace/chats/$team/messages/$id", ['text' => 'x'])->assertForbidden();
        $this->postJson("/workspace/chats/$team/messages/delete", ['ids' => [$id]])->assertOk();
        $this->assertSame([], $this->words($this->karo, $team));
        $this->assertStringNotContainsString('Secret word', DB::table('workspace_chat_messages')->get()->toJson());
        $this->assertSame(0, $this->one($this->karo, $team)['unread']);
    }

    public function test_one_person_has_one_reaction(): void
    {
        $team = $this->team(); $id = $this->say($this->sara, $team, 'Hi')->json('message.id');
        $react = fn (?string $emoji) => $this->actingAs($this->karo)->postJson("/workspace/chats/$team/messages/$id/react", ['emoji' => $emoji]);
        $react('❤️')->assertOk(); $react('👍')->assertOk();
        $now = fn () => collect($this->talk($this->sara, $team)['messages'])->firstWhere('id', $id)['reactions'];
        $this->assertSame([['emoji' => '👍', 'people' => [$this->karo->id]]], $now());
        $react(null)->assertOk(); $this->assertSame([], $now());
        $react('<b>words</b>')->assertUnprocessable();
    }

    public function test_votes_follow_the_kind_of_poll_and_a_secret_one_hides_the_names(): void
    {
        $team = $this->team();
        $ask = fn (array $more) => $this->say($this->sara, $team, ['poll' => $more + ['question' => 'When?', 'options' => ['Sat', 'Sun']]])->assertCreated()->json('message.id');
        $vote = fn (User $user, string $id, int $option) => $this->actingAs($user)->postJson("/workspace/chats/$team/messages/$id/vote", ['option' => $option]);
        $options = fn (string $id) => array_column(collect($this->talk($this->sara, $team)['messages'])->firstWhere('id', $id)['poll']['options'], 'voters');
        $one = $ask([]); $vote($this->karo, $one, 0)->assertOk(); $vote($this->karo, $one, 1)->assertOk();
        $this->assertSame([[], [$this->karo->id]], $options($one));
        $vote($this->karo, $one, 1); $this->assertSame([[], []], $options($one)); $vote($this->karo, $one, 9)->assertUnprocessable();
        $many = $ask(['allowsMany' => true]); $vote($this->karo, $many, 0); $vote($this->karo, $many, 1);
        $this->assertSame([[$this->karo->id], [$this->karo->id]], $options($many));
        $secret = $ask(['showsVoters' => false]); $vote($this->karo, $secret, 0); $vote($this->sara, $secret, 0);
        $this->assertCount(2, $options($secret)[0]); $this->assertNotContains($this->karo->id, $options($secret)[0]); $this->assertContains($this->sara->id, $options($secret)[0]);
        $list = $ask(['isChecklist' => true, 'options' => ['Light']]); $vote($this->karo, $list, 0); $this->assertSame([[$this->karo->id]], $options($list));
        $vote($this->sara, $list, 0); $this->assertSame([[]], $options($list));
    }

    public function test_a_pinned_message_stands_in_the_list_and_says_so(): void
    {
        $team = $this->team(); $id = $this->say($this->sara, $team, 'The plan')->json('message.id');
        $this->actingAs($this->karo)->postJson("/workspace/chats/$team/messages/$id/pin", ['pinned' => true])->assertForbidden();
        $this->actingAs($this->admin)->postJson("/workspace/chats/$team/messages/$id/pin", ['pinned' => true])->assertOk();
        $this->assertSame([$id], array_column($this->one($this->karo, $team)['pinned'], 'id'));
        $note = collect($this->talk($this->karo, $team)['messages'])->last();
        $this->assertNull($note['from']); $this->assertStringContainsString('Admin pinned', $note['text']);
        $this->assertSame(1, $this->one($this->karo, $team)['unread']); // the note itself does not count
    }

    public function test_words_from_a_chat_never_reach_the_activity_log(): void
    {
        $team = $this->team(); $id = $this->say($this->sara, $team, 'Private words')->json('message.id');
        $this->patchJson("/workspace/chats/$team/messages/$id", ['text' => 'Private words two'])->assertOk();
        $this->patchJson("/workspace/chats/$team/messages/".Str::uuid(), ['text' => 'Private words three'])->assertNotFound();
        $this->assertStringNotContainsString('Private words', DB::table('activity_logs')->get()->toJson());
    }

    public function test_a_reply_brings_the_message_it_answers_when_that_one_is_older(): void
    {
        $team = $this->team(); $old = $this->say($this->sara, $team, 'Question')->json('message.id');
        foreach (range(1, 60) as $number) $this->say($this->sara, $team, "M$number");
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team]]])->assertOk();
        $this->say($this->sara, $team, ['text' => 'Answer', 'replyTo' => $old]);
        $this->assertSame(['Question'], array_column($this->talk($this->karo, $team)['quotes'], 'text'));
    }

    // Rules

    public function test_the_rules_hold_for_members_and_not_for_administrators(): void
    {
        $id = $this->group([$this->karo], ['canSend' => false]);
        $this->say($this->karo, $id, 'Hi')->assertForbidden(); $this->say($this->sara, $id, 'Hi')->assertCreated();
        $this->actingAs($this->karo)->patchJson("/workspace/chats/$id", ['rules' => ['canSend' => true]])->assertForbidden();
        $this->patchJson("/workspace/chats/$id", ['name' => 'Mine'])->assertForbidden();
        $this->postJson("/workspace/chats/$id/people", ['people' => [$this->admin->id]])->assertForbidden();
        $this->deleteJson("/workspace/chats/$id/people/{$this->sara->id}")->assertForbidden();
        $this->actingAs($this->sara)->patchJson("/workspace/chats/$id", ['rules' => ['canSend' => true, 'canSendMedia' => false, 'reactions' => 'none']])->assertOk();
        $words = $this->say($this->karo, $id, 'Hi')->assertCreated()->json('message.id');
        $this->say($this->karo, $id, ['spot' => ['latitude' => 36.2, 'longitude' => 44.0, 'name' => 'Studio']])->assertForbidden();
        $this->postJson("/workspace/chats/$id/messages/$words/react", ['emoji' => '👍'])->assertForbidden();
    }

    public function test_slow_mode_makes_members_wait(): void
    {
        $id = $this->group([$this->karo], ['pause' => 30]);
        $this->say($this->karo, $id, 'One')->assertCreated();
        $this->say($this->karo, $id, 'Two')->assertUnprocessable();
        $this->say($this->sara, $id, 'A')->assertCreated(); $this->say($this->sara, $id, 'B')->assertCreated();
        $this->travel(31)->seconds();
        $this->say($this->karo, $id, 'Two')->assertCreated();
    }

    public function test_new_people_see_old_messages_only_when_the_group_allows_it(): void
    {
        $id = $this->group([$this->karo], ['seesHistory' => false]);
        $old = $this->say($this->sara, $id, 'Before')->json('message.id');
        $this->actingAs($this->sara)->postJson("/workspace/chats/$id/people", ['people' => [$this->admin->id]])->assertOk();
        $this->say($this->sara, $id, ['text' => 'After', 'replyTo' => $old])->assertCreated();
        $this->assertSame(['After'], $this->words($this->admin, $id)); $this->assertSame(['Before', 'After'], $this->words($this->karo, $id));
        $this->actingAs($this->admin)->postJson("/workspace/chats/$id/messages/$old/react", ['emoji' => '👍'])->assertNotFound();
        $this->assertSame(1, $this->one($this->admin, $id)['unread']);
        // What the team wrote before the client came stays with the team, unless somebody opens it.
        $rose = $this->rose(); $this->say($this->admin, $rose, 'Between us');
        $this->actingAs($this->admin)->postJson("/workspace/chats/$rose/people", ['people' => [$this->guest->id]])->assertOk();
        $this->assertSame([], $this->words($this->guest, $rose));
        $this->assertStringNotContainsString('Between us', json_encode($this->chats($this->guest)));
    }

    public function test_administrators_manage_people_but_the_team_chat_keeps_everybody(): void
    {
        $id = $this->group([$this->karo, $this->admin]);
        $this->actingAs($this->sara)->patchJson("/workspace/chats/$id/people/{$this->karo->id}", ['standing' => 'admin'])->assertOk();
        $this->actingAs($this->karo)->patchJson("/workspace/chats/$id/people/{$this->sara->id}", ['standing' => 'member'])->assertForbidden();
        $this->deleteJson("/workspace/chats/$id/people/{$this->admin->id}")->assertOk();
        $this->assertNull($this->one($this->admin, $id));
        $team = $this->team();
        $this->actingAs($this->admin)->deleteJson("/workspace/chats/$team/people/{$this->karo->id}")->assertUnprocessable();
        $this->actingAs($this->karo)->postJson('/workspace/chats/leave', ['ids' => [$team]])->assertUnprocessable();
    }

    public function test_a_group_lives_on_when_its_owner_leaves_and_goes_with_the_last_one(): void
    {
        $id = $this->group([$this->karo]); $this->say($this->sara, $id, 'Bye');
        $this->actingAs($this->sara)->postJson('/workspace/chats/leave', ['ids' => [$id]])->assertOk();
        $this->assertSame('owner', $this->one($this->karo, $id)['people'][0]['standing']);
        $this->postJson('/workspace/chats/leave', ['ids' => [$id]])->assertOk();
        $this->assertDatabaseMissing('workspace_chats', ['id' => $id]); $this->assertDatabaseMissing('workspace_chat_messages', ['chat_id' => $id]);
        $rose = $this->rose();
        $this->actingAs($this->admin)->postJson('/workspace/chats/leave', ['ids' => [$rose]])->assertUnprocessable();
    }

    public function test_each_person_orders_the_list_for_themselves(): void
    {
        $team = $this->team(); $id = $this->group([$this->admin]);
        $this->actingAs($this->admin)->putJson('/workspace/chats/pins', ['ids' => [$id, $team]])->assertOk();
        $this->assertSame([$id, $team], collect($this->chats($this->admin))->where('isPinned', true)->pluck('id')->all());
        $this->patchJson("/workspace/chats/$id", ['muted' => true, 'markedUnread' => true])->assertOk();
        $this->postJson('/workspace/chats/archive', ['ids' => [$id], 'away' => true])->assertOk();
        $mine = $this->one($this->admin, $id);
        $this->assertSame([true, true, true, false], [$mine['isMuted'], $mine['isMarkedUnread'], $mine['isArchived'], $mine['isPinned']]);
        $this->assertFalse($this->one($this->sara, $id)['isMuted']);
    }

    // Files

    public function test_a_photo_loses_its_hidden_data_and_opens_for_members_only(): void
    {
        $id = $this->group([$this->karo]);
        $fake = UploadedFile::fake()->image('a.jpg', 3000, 1500); $bytes = file_get_contents($fake->getPathname());
        $half = intdiv(strlen($bytes), 2); $upload = (string) Str::uuid();
        $this->file($this->sara, 'a', substr($bytes, 0, $half), 0, strlen($bytes), $upload)->assertOk();
        $this->file($this->sara, 'a', 'x', strlen($bytes) - 1, strlen($bytes), $upload)->assertStatus(409);
        $this->file($this->sara, 'a', substr($bytes, $half), $half, strlen($bytes), $upload)->assertOk()->assertJsonPath('received', strlen($bytes));
        $media = $this->say($this->sara, $id, ['text' => 'Look', 'media' => [['upload' => $upload, 'kind' => 'photo', 'name' => 'a.jpg']]])->assertCreated()->json('message.media.0');
        $this->assertSame([2560, 1280], [$media['width'], $media['height']]);
        $path = substr($media['address'], strpos($media['address'], '/workspace/'));
        $this->actingAs($this->karo)->get($path)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->get($path, ['Range' => 'bytes=0-9'])->assertStatus(206);
        $this->get("$path/preview")->assertOk();
        $this->get($path, ['X-Viola-Story-File' => '1'])->assertOk()->assertContent('');
        $this->flushHeaders();
        $this->actingAs($this->admin)->get($path)->assertNotFound();
        $this->assertSame([], Storage::disk('local')->files('chats/uploads'));
    }

    public function test_the_team_and_a_client_group_can_have_a_picture_of_their_own(): void
    {
        foreach ([$this->team(), $this->rose()] as $id) {
            $fake = UploadedFile::fake()->image('a.jpg', 600, 600); $upload = (string) Str::uuid(); $bytes = file_get_contents($fake->getPathname());
            $this->file($this->admin, 'a', $bytes, 0, strlen($bytes), $upload)->assertOk();
            $this->patchJson("/workspace/chats/$id", ['photo' => $upload])->assertOk();
            $photo = $this->one($this->admin, $id)['photo'];
            $this->assertStringContainsString("/workspace/chats/$id/photo", $photo);
            $this->get(substr($photo, strpos($photo, '/workspace/')))->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        }
    }

    public function test_a_file_is_only_ever_saved_never_opened_as_a_page(): void
    {
        $id = $this->group([$this->karo]); $upload = (string) Str::uuid();
        $this->file($this->sara, 'x', '<script>alert(1)</script>', id: $upload)->assertOk();
        $path = strstr($this->say($this->sara, $id, ['media' => [['upload' => $upload, 'kind' => 'file', 'name' => '../evil.html']]])->assertCreated()->json('message.media.0.address'), '/workspace/');
        $answer = $this->actingAs($this->karo)->get($path)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff')->assertHeader('Content-Type', 'application/octet-stream');
        $this->assertStringStartsWith('attachment', $answer->headers->get('Content-Disposition')); $this->assertStringNotContainsString('..', $answer->headers->get('Content-Disposition'));
        // Somebody else's upload, or one that is not there.
        $foreign = (string) Str::uuid(); $this->file($this->karo, 'x', 'abc', id: $foreign);
        $this->say($this->sara, $id, ['media' => [['upload' => $foreign, 'kind' => 'file', 'name' => 'x']]])->assertUnprocessable();
        $this->say($this->sara, $id, ['media' => [['upload' => $upload, 'kind' => 'photo', 'name' => 'x']]])->assertUnprocessable();
    }

    public function test_a_forwarded_file_lives_until_its_last_message_is_gone(): void
    {
        $id = $this->group([$this->karo]); $upload = (string) Str::uuid(); $this->file($this->sara, 'x', 'words', id: $upload);
        $first = $this->say($this->sara, $id, ['media' => [['upload' => $upload, 'kind' => 'file', 'name' => 'x.txt']]])->json('message');
        $team = $this->team();
        $this->say($this->admin, $team, ['media' => [['file' => $first['media'][0]['id']]]])->assertUnprocessable(); // not in that group
        $second = $this->say($this->karo, $team, ['media' => [['file' => $first['media'][0]['id']]], 'forwardedFrom' => 'Sara'])->assertCreated()->json('message');
        $this->actingAs($this->sara)->postJson("/workspace/chats/$id/messages/delete", ['ids' => [$first['id']]])->assertOk();
        $this->get(strstr($first['media'][0]['address'], '/workspace/'))->assertNotFound();
        $this->get(strstr($second['media'][0]['address'], '/workspace/'))->assertOk();
        $this->actingAs($this->karo)->postJson("/workspace/chats/$team/messages/delete", ['ids' => [$second['id']]])->assertOk();
        $this->assertSame([], array_filter(Storage::disk('local')->allFiles('chats')));
    }

    public function test_a_video_and_a_voice_message_play_and_lose_their_hidden_data(): void
    {
        $tools = collect(['/opt/homebrew/bin', '/usr/bin'])->first(fn ($one) => is_executable("$one/ffmpeg") && is_executable("$one/ffprobe"));
        if (!$tools) $this->markTestSkipped('ffmpeg is not here.');
        config(['services.client_assets.video_tools' => $tools]);
        $id = $this->group([$this->karo]); $dir = sys_get_temp_dir().'/'.uniqid('chat'); mkdir($dir);
        exec("$tools/ffmpeg -v error -f lavfi -i testsrc=s=320x240:d=1 -f lavfi -i sine=d=1 -pix_fmt yuv420p -metadata comment=hidden-place -shortest $dir/a.mp4 && $tools/ffmpeg -v error -f lavfi -i sine=d=1 -c:a aac $dir/a.m4a");
        $film = (string) Str::uuid(); $voice = (string) Str::uuid();
        $this->file($this->sara, 'a', file_get_contents("$dir/a.mp4"), id: $film); $this->file($this->sara, 'b', file_get_contents("$dir/a.m4a"), id: $voice);
        $media = $this->say($this->sara, $id, ['media' => [['upload' => $film, 'kind' => 'video', 'name' => 'a.mp4']]])->assertCreated()->json('message.media.0');
        $this->assertSame([320, 240], [$media['width'], $media['height']]); $this->assertGreaterThan(0.8, $media['seconds']);
        $this->get(strstr($media['preview'], '/workspace/'))->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->get(strstr($media['address'], '/workspace/'))->assertOk()->assertHeader('Content-Type', 'video/mp4');
        $this->assertStringNotContainsString('hidden-place', implode('', array_map(fn ($one) => Storage::disk('local')->get($one), Storage::disk('local')->allFiles('chats'))));
        $talk = $this->say($this->sara, $id, ['media' => [['upload' => $voice, 'kind' => 'voice', 'wave' => [0, 50, 100]]]])->assertCreated()->json('message.media.0');
        $this->assertSame([0, 50, 100], $talk['wave']); $this->assertGreaterThan(0.8, $talk['seconds']);
        array_map('unlink', glob("$dir/*")); rmdir($dir);
    }

    // Alerts

    private function phone(User $user, string $host = 'apns.violakrd.app', ?string $source = 'native'): int
    {
        $token = bin2hex(random_bytes(40));
        return DB::table('workspace_push_subscriptions')->insertGetId(['user_id' => $user->id, 'endpoint_hash' => hash('sha256', $token),
            'subscription' => Crypt::encryptString(json_encode(array_filter(['endpoint' => "https://$host/$token", 'keys' => ['p256dh' => $token, 'auth' => 'a'], 'source' => $source]))), 'created_at' => now(), 'updated_at' => now()]);
    }

    private function ring(): array
    {
        $this->rang = [];
        $push = new class($this) extends WorkspaceWebPush {
            public function __construct(private ChatsTest $test) {}
            public function send(object $device, array $payload): MessageSentReport
            {
                $this->test->rang[] = [(int) $device->user_id, $payload];
                return new MessageSentReport(new Request('POST', 'https://example.com'), new Response(200), true, 'OK');
            }
        };
        Queue::pushed(DeliverChatPush::class)->each(fn ($job) => $job->handle($push));
        return $this->rang;
    }

    public function test_each_message_rings_even_with_the_same_words(): void
    {
        $team = $this->team(); $this->phone($this->karo); $this->phone($this->sara); $this->phone($this->karo, 'fcm.googleapis.com', null);
        Queue::fake();
        $this->say($this->sara, $team, 'Come')->assertCreated(); $this->say($this->sara, $team, 'Come')->assertCreated();
        $rang = $this->ring();
        $this->assertSame([$this->karo->id, $this->karo->id], array_column($rang, 0)); // once each, never to its writer, never to a browser
        $this->assertSame('/?chat='.$team, $rang[0][1]['url']); $this->assertSame('Sara: Come', $rang[0][1]['body']);
        $this->assertSame('default', $rang[0][1]['sound']); // the phone's own sound, not the one of the workspace alerts
        $this->assertDatabaseCount('workspace_announcements', 0);
    }

    public function test_an_alert_brings_the_round_picture_of_its_chat(): void
    {
        $team = $this->team(); $rose = $this->rose(); $shoot = $this->group([$this->karo]);
        $this->phone($this->karo); $this->phone($this->admin);
        $alert = function (string $chat, User $for) {
            Queue::fake();
            $this->say($this->sara, $chat, 'Come')->assertCreated();
            return collect($this->ring())->firstWhere(0, $for->id)[1];
        };
        // Without a picture the phone draws the sign or the letters by itself.
        $this->assertSame([$team, 'team', null], array_map(fn ($key) => $alert($team, $this->karo)[$key] ?? null, ['chat', 'look', 'face']));
        $this->assertSame(['group', null], array_map(fn ($key) => $alert($shoot, $this->karo)[$key] ?? null, ['look', 'face']));

        // A client's logo and a picture of the group's own open without a login, for the phone is asleep.
        Storage::fake('public');
        Storage::disk('public')->put('clients/9/rose.png', UploadedFile::fake()->image('rose.png', 400, 200)->getContent());
        $this->client->update(['main_logo_path' => 'clients/9/rose.png']);
        DB::table('workspace_chat_members')->updateOrInsert(['chat_id' => $rose, 'user_id' => $this->sara->id], ['standing' => 'member']);
        $logo = $alert($rose, $this->admin);
        $this->assertSame('client', $logo['look']);
        $folder = (string) Str::uuid();
        Storage::disk('local')->put("chats/$folder/poster.jpg", UploadedFile::fake()->image('p.jpg', 300, 300)->getContent());
        DB::table('workspace_chats')->where('id', $shoot)->update(['photo' => $folder]);
        $own = $alert($shoot, $this->karo);
        $this->assertSame('photo', $own['look']);
        $this->assertSame($own['face'], $alert($shoot, $this->karo)['face']); // the same address, so a phone keeps the picture
        // Both kinds of phone get it. The iPhone may only change an alert that says so.
        $apple = \App\Services\WorkspaceApnsPush::message($own); $android = \App\Services\WorkspaceFcmPush::fields($own);
        $this->assertSame([1, 'chat-'.$shoot, 'default', $shoot, 'photo', $own['face']], [$apple['aps']['mutable-content'], $apple['aps']['thread-id'], $apple['aps']['sound'], $apple['chat'], $apple['look'], $apple['face']]);
        $this->assertSame([$shoot, 'photo', $own['face']], [$android['chat'], $android['look'], $android['face']]);
        $this->assertArrayNotHasKey('mutable-content', \App\Services\WorkspaceApnsPush::message(['title' => 'Task'])['aps']);
        auth()->logout();
        $this->get($logo['face'])->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->get($own['face'])->assertOk()->assertHeader('Content-Type', 'image/jpeg');

        // Only that picture, and not for ever.
        $this->get(str_replace($shoot, $rose, $own['face']))->assertNotFound();
        $this->get(substr($own['face'], 0, -1).(str_ends_with($own['face'], '0') ? '1' : '0'))->assertNotFound();
        $this->travel(22)->days();
        $this->get($own['face'])->assertNotFound();
    }

    public function test_silent_read_and_deleted_messages_do_not_ring(): void
    {
        $team = $this->team(); $this->phone($this->karo);
        $this->actingAs($this->karo)->patchJson("/workspace/chats/$team", ['muted' => true])->assertOk();
        Queue::fake();
        $this->say($this->sara, $team, 'Quiet'); $this->assertSame([], $this->ring());
        $this->actingAs($this->karo)->patchJson("/workspace/chats/$team", ['muted' => false]);
        Queue::fake();
        $id = $this->say($this->sara, $team, 'Gone')->json('message.id');
        $this->postJson("/workspace/chats/$team/messages/delete", ['ids' => [$id]]);
        $this->assertSame([], $this->ring());
        Queue::fake();
        $this->say($this->sara, $team, 'Read'); $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team]]]);
        $this->assertSame([], $this->ring());
    }

    public function test_a_mention_rings_through_silence_and_only_for_the_one_who_is_named(): void
    {
        $team = $this->team(); $long = $this->person('designer', 'Karo Ali'); $this->chats($this->admin);
        foreach ([$this->karo, $long, $this->sara] as $one) { $this->phone($one); $this->actingAs($one)->patchJson("/workspace/chats/$team", ['muted' => true])->assertOk(); }
        Queue::fake();
        $this->say($this->admin, $team, 'Hello @Karo, come'); $this->assertSame([$this->karo->id], array_column($this->ring(), 0));
        Queue::fake();
        $this->say($this->admin, $team, 'Hello @karo ali!'); $this->assertSame([$long->id], array_column($this->ring(), 0));
        Queue::fake();
        // A longer word, an address and somebody's own name call nobody.
        $this->say($this->admin, $team, '@Karolina karo@Karo Karo'); $this->say($this->sara, $team, '@Sara'); $this->assertSame([], $this->ring());
        // A mention that was taken out again before the phone rang.
        Queue::fake();
        $id = $this->say($this->admin, $team, '@Karo')->json('message.id');
        $this->patchJson("/workspace/chats/$team/messages/$id", ['text' => 'Nothing'])->assertOk(); $this->assertSame([], $this->ring());
    }

    public function test_a_mention_never_reaches_somebody_outside_the_group(): void
    {
        $rose = $this->rose(); $this->phone($this->karo); $this->phone($this->guest);
        Queue::fake();
        $this->say($this->admin, $rose, '@Karo @Guest'); $this->assertSame([], $this->ring());
    }

    public function test_a_mention_and_a_reply_say_so_and_open_that_message(): void
    {
        $team = $this->team(); $this->phone($this->karo); $this->phone($this->admin);
        $mine = $this->say($this->karo, $team, 'Is it ready?')->json('message.id');
        Queue::fake();
        $id = $this->say($this->sara, $team, '@Karo look at this')->json('message.id');
        $rang = collect($this->ring())->pluck(1, 0);
        $this->assertSame('Sara mentioned you: @Karo look at this', $rang[$this->karo->id]['body']);
        $this->assertSame("/?chat=$team&message=$id", $rang[$this->karo->id]['url']);
        $this->assertSame('Sara: @Karo look at this', $rang[$this->admin->id]['body']); $this->assertSame("/?chat=$team", $rang[$this->admin->id]['url']);
        Queue::fake();
        $id = (string) Str::uuid();
        $this->actingAs($this->sara)->postJson("/workspace/chats/$team/messages", ['id' => $id, 'text' => 'Yes', 'replyTo' => $mine])->assertCreated();
        $rang = collect($this->ring())->pluck(1, 0);
        $this->assertSame(['Sara replied to you: Yes', "/?chat=$team&message=$id"], [$rang[$this->karo->id]['body'], $rang[$this->karo->id]['url']]);
        $this->assertSame('Sara: Yes', $rang[$this->admin->id]['body']);
    }

    private function reacted(User $user, string $chat, string $message, ?string $emoji): void
    {
        $this->actingAs($user)->postJson("/workspace/chats/$chat/messages/$message/react", ['emoji' => $emoji])->assertOk();
    }

    public function test_a_reaction_rings_only_for_the_writer_of_the_message(): void
    {
        $team = $this->team(); foreach ([$this->karo, $this->sara, $this->admin] as $one) $this->phone($one);
        $id = $this->say($this->karo, $team, 'The new menu is ready')->json('message.id');
        // Its writer has long read it, and hears of it all the same.
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team]]]);
        Queue::fake();
        $this->reacted($this->sara, $team, $id, '❤️');
        $rang = $this->ring();
        $this->assertSame([$this->karo->id], array_column($rang, 0));
        $this->assertSame(['Sara reacted ❤️ to “The new menu is ready”', "/?chat=$team&message=$id", $team, 'default'], array_map(fn ($key) => $rang[0][1][$key], ['body', 'url', 'chat', 'sound']));
        // Another picture in its place, or off and on again, is no news.
        Queue::fake();
        $this->reacted($this->sara, $team, $id, '🔥'); $this->reacted($this->sara, $team, $id, null); $this->reacted($this->sara, $team, $id, '🔥');
        $this->assertSame([], $this->ring());
        // One's own reaction is no news either.
        Queue::fake();
        $this->reacted($this->karo, $team, $id, '👍'); $this->assertSame([], $this->ring());
    }

    public function test_a_reaction_that_was_taken_back_or_is_in_a_silent_chat_does_not_ring(): void
    {
        $team = $this->team(); $this->phone($this->karo);
        $id = $this->say($this->karo, $team, 'Hello')->json('message.id');
        Queue::fake();
        $this->reacted($this->sara, $team, $id, '❤️'); $this->reacted($this->sara, $team, $id, null);
        $this->assertSame([], $this->ring());
        // It was never heard, so a later one still is.
        Queue::fake();
        $this->reacted($this->sara, $team, $id, '❤️'); $this->assertCount(1, $this->ring());
        $this->actingAs($this->karo)->patchJson("/workspace/chats/$team", ['muted' => true])->assertOk();
        Queue::fake();
        $this->reacted($this->admin, $team, $id, '❤️'); $this->assertSame([], $this->ring());
    }

    public function test_a_reaction_names_what_it_is_on(): void
    {
        $team = $this->team(); $this->phone($this->karo);
        $id = $this->say($this->karo, $team, 'x')->json('message.id'); $seq = DB::table('workspace_chat_messages')->where('id', $id)->value('seq');
        DB::table('workspace_chat_messages')->where('seq', $seq)->update(['body' => '']);
        $words = function (string $kind) use ($team, $id, $seq) {
            DB::table('workspace_chat_files')->where('message_seq', $seq)->delete();
            DB::table('workspace_chat_files')->insert(['id' => (string) Str::uuid(), 'message_seq' => $seq, 'place' => 0, 'kind' => $kind, 'name' => 'a', 'folder' => (string) Str::uuid(), 'file' => 'a', 'bytes' => 1]);
            \Illuminate\Support\Facades\Cache::flush(); Queue::fake(); $this->reacted($this->sara, $team, $id, null); $this->reacted($this->sara, $team, $id, '🔥');
            return $this->ring()[0][1]['body'];
        };
        $this->assertSame(['Sara reacted 🔥 to your photo', 'Sara reacted 🔥 to your video', 'Sara reacted 🔥 to your voice message', 'Sara reacted 🔥 to your file'], array_map($words, ['photo', 'video', 'voice', 'file']));
    }

    public function test_an_alert_does_not_wait(): void
    {
        $team = $this->team(); $this->phone($this->karo); $id = $this->say($this->karo, $team, 'Hello')->json('message.id');
        Queue::fake();
        $this->reacted($this->sara, $team, $id, '❤️');
        Queue::assertPushed(DeliverChatPush::class, fn ($job) => $job->delay === null);
        // Somebody always stands at the counter: a new shift comes every minute, or every second one when the host skips one, and stays longer than that, and nobody locks it out.
        $shifts = collect(app(\Illuminate\Console\Scheduling\Schedule::class)->events())->filter(fn ($event) => str_contains((string) $event->command, 'queue:work workspace-push'));
        $this->assertCount(3, $shifts);
        foreach ($shifts as $shift) {
            $this->assertMatchesRegularExpression('/--max-time=(\d+)/', $shift->command); preg_match('/--max-time=(\d+)/', $shift->command, $long); preg_match('/--sleep=([\d.]+)/', $shift->command, $rest);
            $this->assertGreaterThan(125, (int) $long[1]);
            // The host's lock comes along as number 3. A worker that kept it would hold back the next round, and the reminders with it.
            $this->assertStringStartsWith('exec 3>&-', $shift->command); $this->assertLessThanOrEqual(0.25, (float) $rest[1]);
            $this->assertSame('* * * * *', $shift->expression); $this->assertFalse($shift->withoutOverlapping); $this->assertTrue($shift->runInBackground);
        }
    }

    public function test_one_connection_carries_many_alerts(): void
    {
        // A small server on this computer counts who knocks.
        $port = random_int(20000, 40000); $log = tempnam(sys_get_temp_dir(), 'knock');
        $code = '$s = stream_socket_server("tcp://127.0.0.1:'.$port.'"); $n = 0; while ($c = @stream_socket_accept($s, 10)) { file_put_contents($argv[1], ++$n); while (($l = fgets($c)) !== false) { $long = 0; while ($l !== false && trim($l) !== "") { if (stripos($l, "content-length:") === 0) $long = (int) substr($l, 15); $l = fgets($c); } if ($long) fread($c, $long); fwrite($c, "HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\n{}"); } }';
        $server = proc_open([PHP_BINARY, '-r', $code, '--', $log], [], $pipes);
        try {
            for ($i = 0; $i < 50 && !($up = @fsockopen('127.0.0.1', $port)); $i++) usleep(20_000);
            fclose($up);
            $send = fn () => \App\Support\OpenLine::post("http://127.0.0.1:$port/", '{}', ['content-type: application/json']);
            foreach ([1, 2, 3] as $n) $this->assertSame([200, '{}', ''], $send());
            $this->assertSame('2', file_get_contents($log)); // the look whether it is up, and one for all three
        } finally { proc_terminate($server); proc_close($server); @unlink($log); }
    }

    private function find(User $user, string $words): array
    {
        return $this->actingAs($user)->postJson('/workspace/chats/search', ['words' => $words])->assertOk()->json('found');
    }

    public function test_a_search_finds_messages_in_every_chat_of_this_person_and_no_other(): void
    {
        $team = $this->team(); $rose = $this->rose(); $group = $this->group();
        $first = $this->say($this->sara, $team, 'The Budget is ready')->json('message.id'); $second = $this->say($this->karo, $group, 'budget again')->json('message.id');
        $this->say($this->admin, $rose, 'Budget of the client');
        $found = $this->find($this->sara, ' budget ');
        $this->assertSame([[$group, $second], [$team, $first]], array_map(fn ($one) => [$one['chat'], $one['message']['id']], $found)); // the newest first
        $this->assertSame([$rose], array_values(array_unique(array_column($this->find($this->admin, 'client'), 'chat'))));
        $this->assertSame([], $this->find($this->guest, 'budget'));
        $this->postJson('/workspace/chats/search', ['words' => 'b'])->assertStatus(422);
    }

    public function test_a_search_leaves_out_what_is_deleted_hidden_or_only_a_note(): void
    {
        $group = $this->group([], ['seesHistory' => false]);
        $gone = $this->say($this->sara, $group, 'secret one')->json('message.id'); $this->postJson("/workspace/chats/$group/messages/delete", ['ids' => [$gone]])->assertOk();
        $this->say($this->sara, $group, 'secret two'); $this->postJson("/workspace/chats/$group/people", ['people' => [$this->admin->id]])->assertOk();
        $this->assertSame([], $this->find($this->admin, 'secret'));
        $this->assertCount(1, $this->find($this->sara, 'secret'));
        $this->assertSame([], $this->find($this->sara, 'Admin')); // "Sara added Admin"
    }

    public function test_signs_in_a_search_are_only_letters_and_file_names_are_found(): void
    {
        $team = $this->team(); $this->say($this->sara, $team, 'Sale 50% off'); $this->say($this->sara, $team, 'Sale 500 off');
        $this->assertCount(1, $this->find($this->sara, '50%')); $this->assertSame([], $this->find($this->sara, 'S_le')); $this->assertSame([], $this->find($this->sara, 'a!e'));
        $seq = DB::table('workspace_chat_messages')->max('seq');
        DB::table('workspace_chat_files')->insert(['id' => (string) Str::uuid(), 'message_seq' => $seq, 'kind' => 'file', 'name' => 'Contract.pdf', 'folder' => (string) Str::uuid(), 'file' => 'file', 'place' => 0, 'bytes' => 1]);
        $this->assertCount(1, $this->find($this->sara, 'contract'));
    }

    public function test_ones_own_messages_do_not_make_the_first_page_longer(): void
    {
        $group = $this->group();
        $rows = array_map(fn ($n) => ['id' => (string) Str::uuid(), 'chat_id' => $group, 'user_id' => $this->sara->id, 'author' => 'Sara', 'body' => "$n", 'revision' => 1, 'created_at' => now()], range(1, 90));
        DB::table('workspace_chat_messages')->insert($rows);
        $page = $this->talk($this->sara, $group);
        $this->assertCount(60, $page['messages']);
        $this->assertTrue($page['more']);
        // For somebody who has not read them, all of them come at once.
        $this->assertCount(91, $this->talk($this->karo, $group)['messages']);
    }

    private function doing(User $user): array { return $this->actingAs($user)->getJson('/workspace/chats/doing')->assertOk()->json('doing'); }

    // One message, one day

    public function test_everybody_in_the_chat_sees_who_has_seen_a_message_and_when(): void
    {
        $team = $this->team(); $id = (string) Str::uuid();
        $this->travelTo(now()->startOfSecond());
        $this->say($this->sara, $team, 'The photos are ready', $id)->assertCreated();
        $this->travel(5)->minutes(); $first = now()->getTimestamp();
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team, 'upTo' => $id]]])->assertOk();
        $this->travel(5)->minutes(); $second = now()->getTimestamp();
        $this->actingAs($this->admin)->postJson('/workspace/chats/read', ['chats' => [['id' => $team, 'upTo' => $id]]])->assertOk();
        $this->say($this->sara, $team, 'Later', $later = (string) Str::uuid());
        $this->travel(5)->minutes();
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team]]])->assertOk();
        $seen = fn (User $who, string $message) => $this->actingAs($who)->getJson("/workspace/chats/$team/messages/$message/seen")->assertOk()->json('seen');
        $all = [['person' => $this->karo->id, 'at' => $first], ['person' => $this->admin->id, 'at' => $second]];
        $this->assertSame($all, $seen($this->sara, $id));
        // Also for a message of somebody else. The one who wrote it is not in the list.
        $this->assertSame($all, $seen($this->karo, $id));
        $this->assertSame([$this->karo->id], array_column($seen($this->sara, $later), 'person'));
        $this->actingAs($this->guest)->getJson("/workspace/chats/$team/messages/$id/seen")->assertNotFound();
        $this->actingAs($this->sara)->postJson("/workspace/chats/$team/messages/delete", ['ids' => [$id]])->assertOk();
        $this->getJson("/workspace/chats/$team/messages/$id/seen")->assertNotFound();
    }

    public function test_who_left_the_group_is_not_among_those_who_have_seen_it(): void
    {
        $group = $this->group([$this->karo, $this->admin]); $id = (string) Str::uuid();
        $this->say($this->sara, $group, 'Hello', $id);
        foreach ([$this->karo, $this->admin] as $one) $this->actingAs($one)->postJson('/workspace/chats/read', ['chats' => [['id' => $group]]])->assertOk();
        $this->actingAs($this->karo)->postJson('/workspace/chats/leave', ['ids' => [$group]])->assertOk();
        $this->assertSame([$this->admin->id], array_column($this->actingAs($this->sara)->getJson("/workspace/chats/$group/messages/$id/seen")->json('seen'), 'person'));
    }

    public function test_the_calendar_knows_the_first_message_of_every_day(): void
    {
        $team = $this->team(); $ids = [];
        foreach (['2026-12-01 23:59:00', '2026-12-02 00:01:00', '2026-12-02 15:00:00', '2026-12-20 09:00:00'] as $at) {
            $this->travelTo(\Carbon\Carbon::parse($at));
            $this->say($this->sara, $team, $at, $ids[] = (string) Str::uuid())->assertCreated();
        }
        $this->actingAs($this->sara)->postJson("/workspace/chats/$team/messages/delete", ['ids' => [$ids[1]]])->assertOk();
        $days = $this->actingAs($this->karo)->getJson("/workspace/chats/$team/days")->assertOk()->json('days');
        $this->assertSame([$ids[0], $ids[2], $ids[3]], array_column($days, 'message'));
        $this->assertSame(['2026-12-01', '2026-12-02', '2026-12-20'], array_column($days, 'day'));
        $this->assertSame(\Carbon\Carbon::parse('2026-12-02 15:00:00')->getTimestamp(), $days[1]['at']);
        $this->actingAs($this->guest)->getJson("/workspace/chats/$team/days")->assertNotFound();
    }

    public function test_the_calendar_holds_no_day_from_before_somebody_may_read(): void
    {
        $group = $this->group([$this->admin], ['seesHistory' => false]);
        $this->travelTo(now()->subDays(3)); $this->say($this->sara, $group, 'Before');
        $this->travelBack();
        $this->actingAs($this->sara)->postJson("/workspace/chats/$group/people", ['people' => [$this->karo->id]])->assertOk();
        $this->say($this->sara, $group, 'After', $id = (string) Str::uuid());
        $days = $this->actingAs($this->karo)->getJson("/workspace/chats/$group/days")->assertOk()->json('days');
        $this->assertCount(1, $days);
        $this->assertSame(now()->format('Y-m-d'), $days[0]['day']);
    }

    public function test_one_answer_reaches_back_to_a_message_far_above(): void
    {
        $team = $this->team(); $rows = [];
        foreach (range(1, 700) as $one) $rows[] = ['id' => (string) Str::uuid(), 'chat_id' => $team, 'user_id' => $this->sara->id, 'author' => 'Sara', 'body' => "m$one", 'revision' => 1, 'created_at' => now()];
        foreach (array_chunk($rows, 100) as $part) DB::table('workspace_chat_messages')->insert($part);
        $before = (int) DB::table('workspace_chat_messages')->max('seq') + 1;
        $asked = $this->talk($this->karo, $team, "?before=$before&to={$rows[200]['id']}");
        $texts = array_column($asked['messages'], 'text');
        $this->assertContains('m201', $texts); $this->assertTrue($asked['more']);
        // A little of what stands above it comes along.
        $this->assertSame('m181', $texts[0]);
        // Never more than this at once, and one that is not here changes nothing.
        $this->assertCount(\App\Support\Chats::FAR, $this->talk($this->karo, $team, "?before=$before&to={$rows[0]['id']}")['messages']);
        $this->assertCount(60, $this->talk($this->karo, $team, "?before=$before&to=".Str::uuid())['messages']);
    }

    public function test_older_messages_bring_along_who_has_seen_them(): void
    {
        $team = $this->team();
        $this->say($this->sara, $team, 'Old', $old = (string) Str::uuid())->assertSuccessful();
        $this->actingAs($this->karo)->postJson('/workspace/chats/read', ['chats' => [['id' => $team]]])->assertOk();
        $rows = [];
        foreach (range(1, 130) as $one) $rows[] = ['id' => (string) Str::uuid(), 'chat_id' => $team, 'user_id' => $this->sara->id, 'author' => 'Sara', 'body' => "m$one", 'revision' => 1, 'created_at' => now()];
        DB::table('workspace_chat_messages')->insert($rows);
        $page = $this->talk($this->sara, $team);
        $this->assertArrayNotHasKey($old, $page['seen']);
        $older = $this->talk($this->sara, $team, "?before={$page['messages'][0]['seq']}&to=$old");
        $this->assertSame([$this->karo->id], array_keys($older['seen'][$old]));
        // Written after the last look, so nobody has seen it.
        $this->assertArrayNotHasKey($rows[0]['id'], $older['seen']);
    }

    public function test_the_others_see_who_is_writing_sending_or_recording(): void
    {
        $chat = $this->group();
        $marks = sys_get_temp_dir().'/viola-doing-'.Str::random(8);
        \App\Support\LiveSignal::$directory = $marks;
        try {
            $do = fn (User $user, ?string $what) => $this->actingAs($user)->postJson("/workspace/chats/$chat/doing", ['what' => $what]);
            $do($this->sara, 'typing')->assertOk();
            $this->assertFileExists("$marks/chat-doing");
            $this->assertSame([['chat' => $chat, 'person' => $this->sara->id, 'what' => 'typing']], $this->doing($this->karo));
            $this->assertSame([], $this->doing($this->sara), 'nobody is told about themselves');
            $this->assertSame([], $this->doing($this->guest), 'and nobody who is not in the chat');
            $do($this->guest, 'typing')->assertNotFound();
            $do($this->sara, 'sleeping')->assertUnprocessable();

            // Saying the same again keeps it alive without waking every phone. Something else does wake them.
            unlink("$marks/chat-doing");
            $do($this->sara, 'typing')->assertOk();
            $this->assertFileDoesNotExist("$marks/chat-doing");
            foreach (['recording', 'photo', 'video', 'file', 'voice'] as $what) {
                $do($this->sara, $what)->assertOk();
                $this->assertSame($what, $this->doing($this->karo)[0]['what']);
            }
            $this->assertFileExists("$marks/chat-doing");

            // A phone that lost its connection stops by itself.
            $this->travel(15)->seconds();
            $this->assertSame([], $this->doing($this->karo));
            $do($this->sara, 'typing')->assertOk();
            $this->assertCount(1, $this->doing($this->karo));
            $do($this->sara, null)->assertOk();
            $this->assertSame([], $this->doing($this->karo));

            // The message itself ends it.
            $do($this->sara, 'typing')->assertOk();
            $this->say($this->sara, $chat, 'Done')->assertSuccessful();
            $this->assertSame([], $this->doing($this->karo));
        } finally {
            \App\Support\LiveSignal::$directory = null;
            \Illuminate\Support\Facades\File::deleteDirectory($marks);
        }
    }

    public function test_only_who_may_write_is_shown_as_writing(): void
    {
        $chat = $this->group([], ['canSend' => false]);
        $this->actingAs($this->karo)->postJson("/workspace/chats/$chat/doing", ['what' => 'typing'])->assertForbidden();
        $this->assertSame([], $this->doing($this->sara));
    }
}
