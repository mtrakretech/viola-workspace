<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Story;
use App\Models\User;
use App\Support\StoryAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StoryRulesTest extends TestCase
{
    use RefreshDatabase;

    private function person(string ...$roles): User
    {
        $user = User::factory()->create(['is_active' => true]);
        foreach ($roles as $slug) $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => ucfirst($slug)]));
        return $user->fresh();
    }

    private function rule(User $admin, string $scope, int $subject, array $permissions)
    {
        return $this->actingAs($admin)->postJson('/workspace/stories/settings/rule', ['scope' => $scope, 'subject_id' => $subject, 'permissions' => $permissions])->assertOk();
    }

    private function story(User $author, array $audience, array $extra = []): Story
    {
        return Story::create($extra + ['user_id' => $author->id, 'kind' => 'text', 'caption' => 'Hi', 'expires_at' => now()->addDay(),
            'audience' => $audience + ['team' => false, 'clients' => false, 'roles' => [], 'users' => []]]);
    }

    private function sees(User $viewer): array
    {
        return collect(StoryAccess::feed($viewer->fresh())['people'] ?? [])->flatMap(fn ($p) => array_column($p['stories'], 'id'))->sort()->values()->all();
    }

    public function test_only_super_admin_has_stories_until_rules_are_saved(): void
    {
        $this->assertTrue(StoryAccess::for($this->person('super-admin'))['post']);
        foreach (['viola-staff', 'manager', 'client'] as $role) $this->assertNull(StoryAccess::feed($this->person($role)));
    }

    public function test_settings_are_for_super_admins_only(): void
    {
        $target = $this->person('designer');
        foreach (['manager', 'viola-staff', 'client'] as $role) {
            $user = $this->person($role);
            $this->rule($this->person('super-admin'), 'user', $user->id, ['post' => true, 'manage' => true]);
            $this->actingAs($user)->getJson('/workspace/stories/settings')->assertForbidden();
            $this->getJson('/workspace/stories/settings/check/'.$target->id)->assertForbidden();
            foreach (['' => [], '/rule' => ['scope' => 'team', 'subject_id' => 0, 'permissions' => ['watch' => true]], '/order' => ['roles' => [1]], '/preset' => ['preset' => 'everyone']] as $path => $body) {
                $this->postJson('/workspace/stories/settings'.$path, $body)->assertForbidden();
            }
        }
    }

    public function test_person_beats_role_beats_default_and_top_role_wins(): void
    {
        $admin = $this->person('super-admin');
        $user = $this->person('designer', 'manager');
        $designer = Role::where('slug', 'designer')->value('id'); $manager = Role::where('slug', 'manager')->value('id');
        $this->rule($admin, 'team', 0, ['watch' => true, 'per_day' => 1, 'video_seconds' => 10]);
        $this->assertSame(1, StoryAccess::for($user->fresh())['per_day']);
        $this->rule($admin, 'role', $designer, ['per_day' => 2]);
        $this->rule($admin, 'role', $manager, ['per_day' => 3, 'post' => true]);
        $this->assertSame(2, StoryAccess::for($user->fresh())['per_day']);
        $this->actingAs($admin)->postJson('/workspace/stories/settings/order', ['roles' => [$manager, $designer]])->assertOk();
        $this->assertSame(3, StoryAccess::for($user->fresh())['per_day']);
        $this->rule($admin, 'user', $user->id, ['per_day' => 9, 'post' => false]);
        $check = $this->actingAs($admin)->getJson('/workspace/stories/settings/check/'.$user->id)->assertOk();
        $check->assertJsonPath('values.per_day', 9)->assertJsonPath('sources.per_day', 'Personal rule')->assertJsonPath('values.post', false)
            ->assertJsonPath('values.video_seconds', 10)->assertJsonPath('sources.video_seconds', 'Team default');
        $this->postJson('/workspace/stories/settings/rule', ['scope' => 'user', 'subject_id' => $user->id, 'remove' => true, 'permissions' => []])->assertOk();
        $this->assertTrue(StoryAccess::for($user->fresh())['post']);
    }

    public function test_future_people_and_roles_follow_the_defaults(): void
    {
        $this->actingAs($this->person('super-admin'))->postJson('/workspace/stories/settings/preset', ['preset' => 'team-clients'])->assertOk();
        $this->assertTrue(StoryAccess::for($this->person('a-brand-new-role'))['post']);
        $client = StoryAccess::for($this->person('client'));
        $this->assertTrue($client['watch']); $this->assertFalse($client['post']);
    }

    public function test_clients_see_only_what_is_shared_with_clients(): void
    {
        $admin = $this->person('super-admin');
        $this->actingAs($admin)->postJson('/workspace/stories/settings/preset', ['preset' => 'everyone'])->assertOk();
        $staff = $this->person('designer'); $other = $this->person('manager');
        $client = $this->person('client'); $rival = $this->person('client');
        $clientRole = Role::where('slug', 'client')->value('id');
        $team = $this->story($staff, ['team' => true]);
        $shared = $this->story($staff, ['clients' => true]);
        $named = $this->story($staff, ['users' => [$client->id]]);
        $byRole = $this->story($staff, ['roles' => [$clientRole]]);
        $rivalStory = $this->story($rival, ['team' => true, 'clients' => true]);

        $this->assertSame([$shared->id, $named->id], $this->sees($client));
        $this->assertSame([$team->id, $rivalStory->id], $this->sees($other));
        foreach ([$team, $byRole, $rivalStory] as $hidden) {
            $this->actingAs($client)->getJson("/workspace/stories/{$hidden->id}/media")->assertNotFound();
            $this->postJson("/workspace/stories/{$hidden->id}/view", ['watched_ms' => 1, 'finished' => false])->assertNotFound();
        }
        $general = StoryAccess::general();
        $this->actingAs($admin)->postJson('/workspace/stories/settings', ['clients_see_clients' => true] + $general)->assertOk();
        $this->assertContains($rivalStory->id, StoryAccess::feed($client->fresh()) ? $this->sees($client) : []);
    }

    public function test_watch_from_limits_authors_and_the_main_switch_stops_everyone(): void
    {
        $admin = $this->person('super-admin');
        $designer = $this->person('designer'); $manager = $this->person('manager'); $viewer = $this->person('viola-staff');
        $this->rule($admin, 'team', 0, ['watch' => true, 'watch_from' => ['team' => false, 'clients' => false, 'roles' => [Role::where('slug', 'designer')->value('id')], 'users' => []]]);
        $a = $this->story($designer, ['team' => true]); $b = $this->story($manager, ['team' => true]);
        $this->assertSame([$a->id], $this->sees($viewer));
        $this->rule($admin, 'user', $viewer->id, ['watch_from' => ['team' => false, 'clients' => false, 'roles' => [], 'users' => [$manager->id]]]);
        $this->assertSame([$b->id], $this->sees($viewer));
        $this->actingAs($admin)->postJson('/workspace/stories/settings', ['enabled' => false] + StoryAccess::general())->assertOk();
        $this->assertNull(StoryAccess::feed($viewer->fresh())); $this->assertNull(StoryAccess::feed($admin->fresh()));
    }
}
