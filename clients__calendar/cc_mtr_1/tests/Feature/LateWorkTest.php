<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LateWorkTest extends TestCase
{
    use RefreshDatabase;

    private const PAGE = '/reports/late-work';

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_the_list_follows_the_same_rules_as_a_single_task(): void
    {
        [$admin, $person] = [$this->account('super-admin'), $this->account('designer')];
        $dates = ['scheduled_date', 'prepare_date', 'production_date', 'cgi_date'];
        $statuses = ['status', 'prepare_status', 'production_status', 'cgi_status'];
        for ($used = 1; $used < 16; $used++) for ($done = 0; $done < 16; $done++) {
            $values = [];
            foreach ($dates as $bit => $column) $values[$column] = $used & (1 << $bit) ? today()->subDays(3)->toDateString() : null;
            foreach ($statuses as $bit => $column) $values[$column] = $done & (1 << $bit) ? 'completed' : 'pending';
            $this->task($person, $values);
        }
        $open = Task::all()->reject->isEffectivelyCompleted()->pluck('id');
        $this->actingAs($admin)->get(self::PAGE)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Reports/LateWork', false)
            ->where('tasks', fn ($tasks) => collect($tasks)->pluck('id')->sort()->values()->all() === $open->sort()->values()->all() && collect($tasks)->every('late')));

        $this->post(self::PAGE.'/complete', ['tasks' => $open->all()])->assertSessionHasNoErrors()->assertRedirect();
        $this->assertTrue(Task::all()->every->isEffectivelyCompleted());
        $this->assertStringContainsString(' and '.($open->count() - 1).' more', DB::table('activity_logs')->orderByDesc('id')->value('description'));
    }

    public function test_only_past_work_is_late_and_finished_times_stay(): void
    {
        [$admin, $person] = [$this->account('super-admin'), $this->account('designer')];
        $late = $this->task($person, ['scheduled_date' => today()->subDay()]);
        $today = $this->task($person, ['scheduled_date' => today()]);
        $waiting = $this->task($person, ['prepare_date' => today()->subWeek(), 'scheduled_date' => today()->addDay(), 'prepare_status' => 'completed', 'prepared_at' => '2026-11-01 10:00:00']);
        $done = $this->task($person, ['scheduled_date' => today()->subDay(), 'status' => 'completed', 'completed_at' => '2026-11-01 10:00:00']);
        $hidden = $this->task($person, ['scheduled_date' => today()->subDay(), 'client_id' => Client::create(['name' => 'Left', 'is_active' => false])->id]);

        $this->actingAs($admin)->get('/reports')->assertInertia(fn (Assert $page) => $page->where('lateWork', 1));
        $this->get(self::PAGE)->assertInertia(fn (Assert $page) => $page
            ->where('tasks', fn ($tasks) => collect($tasks)->pluck('late', 'id')->all() == [$late->id => true, $today->id => false, $waiting->id => false]));

        $this->post(self::PAGE.'/complete', ['tasks' => [$waiting->id, $done->id, $hidden->id]]);
        $this->assertSame('2026-11-01 10:00:00', (string) $waiting->fresh()->prepared_at);
        $this->assertSame('2026-11-01 10:00:00', (string) $done->fresh()->completed_at);
        $this->assertSame('pending', Task::withoutGlobalScopes()->find($hidden->id)->status);
        $this->assertSame('pending', $late->fresh()->status);
    }

    public function test_handover_replaces_one_person_and_keeps_the_rest(): void
    {
        [$admin, $old, $mate, $new] = [$this->account('super-admin'), $this->account('designer'), $this->account('designer'), $this->account('designer')];
        $own = $this->task($old);
        $shared = $this->task($old);
        $shared->assignees()->attach([$old->id, $mate->id]);
        $helping = $this->task($mate);
        $helping->assignees()->attach([$mate->id, $old->id]);
        $withNew = $this->task($old);
        $withNew->assignees()->attach([$old->id, $new->id]);
        $finished = $this->task($old, ['status' => 'completed']);
        $others = $this->task($mate);
        $all = [$own->id, $shared->id, $helping->id, $withNew->id, $finished->id, $others->id];

        $this->actingAs($admin)->post(self::PAGE.'/handover', ['tasks' => $all, 'from' => $old->id, 'to' => $new->id])->assertSessionHasNoErrors();
        $people = fn (Task $task) => [$task->fresh()->user_id, $task->fresh()->assignees->pluck('id')->sort()->values()->all()];
        $this->assertSame([$new->id, []], $people($own));
        $this->assertSame([$new->id, [$mate->id, $new->id]], $people($shared));
        $this->assertSame([$mate->id, [$mate->id, $new->id]], $people($helping));
        $this->assertSame([$new->id, [$new->id]], $people($withNew));
        $this->assertSame([$old->id, []], $people($finished));
        $this->assertSame([$mate->id, []], $people($others));

        // Without a person chosen, the owner of each task is replaced.
        $this->post(self::PAGE.'/handover', ['tasks' => [$own->id, $others->id], 'to' => $old->id])->assertSessionHasNoErrors();
        $this->assertSame([$old->id, $old->id], [$own->fresh()->user_id, $others->fresh()->user_id]);
        $this->assertSame(0, DB::table('workspace_announcements')->count());
    }

    public function test_only_super_admins_and_only_active_team_members(): void
    {
        [$admin, $manager, $client, $gone] = [$this->account('super-admin'), $this->account('manager'), $this->account('client'), $this->account('designer')];
        $gone->update(['is_active' => false]);
        $task = $this->task($manager);
        foreach ([$manager, $client] as $person) {
            $this->actingAs($person)->get(self::PAGE)->assertForbidden();
            $this->post(self::PAGE.'/complete', ['tasks' => [$task->id]])->assertForbidden();
            $this->post(self::PAGE.'/handover', ['tasks' => [$task->id], 'to' => $admin->id])->assertForbidden();
        }
        $this->actingAs($manager)->get('/reports')->assertInertia(fn (Assert $page) => $page->where('lateWork', null));
        $this->actingAs($admin);
        foreach ([$gone, $client] as $person) $this->post(self::PAGE.'/handover', ['tasks' => [$task->id], 'to' => $person->id])->assertSessionHasErrors('to');
        $this->assertSame([$manager->id, 'pending'], [$task->fresh()->user_id, $task->fresh()->status]);
    }

    private function account(string $slug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]));
        return $user;
    }

    private function task(User $owner, array $values = []): Task
    {
        return Task::create($values + ['client_id' => Client::firstOrCreate(['name' => 'Fixture'], ['is_active' => true])->id, 'user_id' => $owner->id, 'created_by' => $owner->id,
            'work_type_id' => WorkType::firstOrCreate(['slug' => 'post'], ['name' => 'Design', 'color' => '#777777'])->id,
            'scheduled_date' => array_intersect_key($values, array_flip(['prepare_date', 'production_date', 'cgi_date'])) ? null : today()->subDay()])->fresh();
    }
}
