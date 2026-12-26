<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\ProductionPlan;
use App\Models\Role;
use App\Models\Setting;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class UserRemovalTest extends TestCase
{
    use RefreshDatabase;

    public function test_deleting_a_user_with_attendance_keeps_shared_work(): void
    {
        Storage::fake('local');
        [$admin, $leaving, $mate, $writer, $gone] = [$this->account('super-admin'), $this->account('designer'), $this->account('designer'), $this->account('content-writer'), $this->account('manager')];
        $gone->update(['is_active' => false]);
        $shared = $this->task($leaving, $writer);
        $shared->assignees()->attach([$leaving->id, $mate->id]);
        $created = $this->task($leaving, $writer);
        $inactive = $this->task($leaving, $gone);
        $made = $this->task($mate, $leaving);

        $own = $this->request($leaving, $admin);
        $reviewed = $this->request($mate, $leaving);
        foreach ([[$own, $leaving], [$own, $admin], [$reviewed, $leaving], [$reviewed, $mate]] as [$id, $author]) {
            DB::table('workspace_attendance_messages')->insert(['request_id' => $id, 'user_id' => $author->id, 'body' => 'x', 'created_at' => now()]);
        }
        DB::table('workspace_attendance_chat')->insert(['user_id' => $leaving->id, 'body' => 'x', 'created_at' => now()]);
        Storage::disk('local')->put('attendance-proofs/'.$own, 'x');
        Storage::disk('local')->put('attendance-proofs/'.$reviewed, 'x');
        foreach ([$mate, $leaving] as $person) {
            DB::table('calendar_reminders')->insert(['created_by' => $leaving->id, 'user_id' => $person->id, 'note' => 'x', 'remind_at' => now()]);
        }

        $this->actingAs($admin)->delete('/users/'.$leaving->id)->assertSessionHasNoErrors()->assertRedirect();

        $this->assertNull($leaving->fresh());
        $this->assertSame($mate->id, (int) $shared->fresh()->user_id);
        $this->assertSame($writer->id, (int) $created->fresh()->user_id);
        $this->assertSame($admin->id, (int) $inactive->fresh()->user_id);
        $this->assertSame([$mate->id, $admin->id], [(int) $made->fresh()->user_id, (int) $made->fresh()->created_by]);
        $this->assertSame([$reviewed], DB::table('workspace_attendance_requests')->pluck('id')->all());
        $this->assertNull(DB::table('workspace_attendance_requests')->value('reviewer_id'));
        $this->assertSame([$mate->id], DB::table('workspace_attendance_messages')->pluck('user_id')->map(fn ($id) => (int) $id)->all());
        $this->assertDatabaseCount('workspace_attendance_chat', 0);
        $this->assertSame([$admin->id], DB::table('calendar_reminders')->pluck('created_by')->map(fn ($id) => (int) $id)->all());
        Storage::disk('local')->assertMissing('attendance-proofs/'.$own);
        Storage::disk('local')->assertExists('attendance-proofs/'.$reviewed);
    }

    public function test_reports_keep_a_deleted_persons_name_on_finished_work(): void
    {
        $this->withoutVite();
        [$admin, $first, $second] = [$this->account('super-admin'), $this->account('designer'), $this->account('designer')];
        $admin->update(['name' => 'Admin Person']);
        $first->update(['name' => 'First Person']);
        $second->update(['name' => 'Second Person']);
        $done = $this->task($first, $second);
        $done->markCompleted();
        $open = $this->task($first, $second);
        $this->task($second, $admin)->markCompleted();
        $plan = ProductionPlan::create(['client_id' => $done->client_id, 'month' => now()->format('Y-m'), 'source_count' => 1]);
        $entry = $plan->entries()->create(['position' => 1, 'recording_name' => 'Reel', 'updated_by' => $first->id]);
        DB::table('production_entry_changes')->insert(['production_entry_id' => $entry->id, 'actor' => $first->name, 'actor_id' => $first->id, 'changes' => '{}', 'created_at' => now()]);

        $this->actingAs($admin)->delete('/users/'.$first->id)->assertSessionHasNoErrors();
        $this->assertSame(['First Person' => [1, 0], 'Second Person' => [1, 1]], $this->reported());
        $this->assertSame('First Person', $entry->fresh()->editorName());
        $this->assertSame($second->id, (int) $open->fresh()->user_id);

        // The one who took it over leaves too: the finished work keeps its first name.
        $this->delete('/users/'.$second->id)->assertSessionHasNoErrors();
        $this->assertSame(['Admin Person' => [0, 1], 'First Person' => [1, 0], 'Second Person' => [1, 0]], $this->reported());

        // Reopened work belongs to its new owner again.
        $done->fresh()->update(['status' => 'pending']);
        $this->assertArrayNotHasKey('First Person', $this->reported());
        $this->assertStringNotContainsString('former_owner', json_encode(Setting::getAllSettings()));
        $this->get('/settings')->assertDontSee('former_owner');
    }

    /** @return array<string, array{int, int}> name => [completed, pending] */
    private function reported(): array
    {
        $stats = $this->get('/reports')->assertOk()->viewData('page')['props']['stats'];
        $this->assertEqualsCanonicalizing(array_column($stats['employees'], 'name'), array_column($stats['completion'], 'name'));
        $people = collect($stats['completion'])->mapWithKeys(fn ($row) => [$row['name'] => [$row['completed'], $row['pending']]])->all();
        ksort($people);
        return $people;
    }

    public function test_only_super_admins_delete_users_and_super_admins_are_kept(): void
    {
        [$admin, $other, $staff] = [$this->account('super-admin'), $this->account('super-admin'), $this->account('manager')];
        $this->actingAs($staff)->delete('/users/'.$other->id)->assertForbidden();
        $this->actingAs($admin)->delete('/users/'.$other->id)->assertSessionHasErrors('error');
        $this->assertNotNull($other->fresh());
    }

    private function account(string $slug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]));
        return $user;
    }

    private function task(User $owner, User $creator): Task
    {
        return Task::create(['client_id' => Client::firstOrCreate(['name' => 'Fixture'], ['is_active' => true])->id, 'user_id' => $owner->id, 'created_by' => $creator->id,
            'work_type_id' => WorkType::firstOrCreate(['slug' => 'posting'], ['name' => 'Posting', 'color' => '#777777'])->id, 'scheduled_date' => now()->toDateString()]);
    }

    private function request(User $person, User $reviewer): string
    {
        $id = (string) Str::uuid();
        DB::table('workspace_attendance_requests')->insert(['id' => $id, 'user_id' => $person->id, 'reviewer_id' => $reviewer->id, 'kind' => 'leave', 'start_date' => now()->toDateString(), 'created_at' => now(), 'updated_at' => now()]);
        return $id;
    }
}
