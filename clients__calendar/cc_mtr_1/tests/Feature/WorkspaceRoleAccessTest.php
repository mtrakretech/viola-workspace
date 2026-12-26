<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class WorkspaceRoleAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_writer_and_super_admin_can_create_calendar_tasks(): void
    {
        $writer = $this->account('content-writer');
        $other = $this->account('employee');
        $other->permissions()->attach(Permission::firstOrCreate(['slug' => 'create-tasks'], ['name' => 'Create tasks']));
        $client = Client::create(['name' => 'Assigned client', 'is_active' => true]);
        $unassigned = Client::create(['name' => 'Other client', 'is_active' => true]);
        $writer->workspaceClientAssignments()->attach($client);
        $type = WorkType::firstOrCreate(['slug' => 'posting'], ['name' => 'Posting', 'color' => '#777777']);
        $payload = ['user_id' => $other->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'task_mode' => 'post', 'scheduled_date' => '2026-11-14'];
        $this->actingAs($other)->post('/tasks', $payload)->assertForbidden();
        $this->actingAs($writer)->post('/tasks', array_merge($payload, ['client_id' => $unassigned->id]))->assertForbidden();
        $this->post('/tasks', $payload)->assertSessionHasNoErrors();
        $this->assertDatabaseHas('tasks', ['client_id' => $client->id, 'user_id' => $other->id, 'created_by' => $writer->id]);
        $this->post('/calendar/import-schedule', [])->assertForbidden();
    }

    public function test_post_completion_notification_is_optional_and_limited_to_active_manager_and_writer_roles(): void
    {
        $employee = $this->account('designer');
        $manager = $this->account('manager');
        $writer = $this->account('content-writer');
        $other = $this->account('super-admin');
        $inactive = $this->account('manager');
        $inactive->update(['is_active' => false]);
        $client = Client::create(['name' => 'Example client', 'is_active' => true]);
        $first = $this->task($employee, $client);
        $this->actingAs($employee)->put('/tasks/'.$first->id.'/complete', ['notify_roles' => false])->assertRedirect();
        $this->assertDatabaseCount('workspace_announcements', 0);
        $task = $this->task($employee, $client);
        $this->actingAs($other)->put('/tasks/'.$task->id.'/complete', ['notify_roles' => false])->assertRedirect();
        $task->update(['status' => 'pending']);
        $this->actingAs($employee)->put('/tasks/'.$task->id.'/complete', ['notify_roles' => true])->assertRedirect();
        // "Post completed" goes to content writers only.
        $this->assertDatabaseHas('workspace_announcements', ['title' => 'پۆست تەواو کرا ✅', 'recipient_count' => 1]);
        $id = DB::table('workspace_announcements')->value('id');
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['announcement_id' => $id, 'user_id' => $manager->id]);
        $this->assertDatabaseHas('workspace_announcement_recipients', ['announcement_id' => $id, 'user_id' => $writer->id]);
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['announcement_id' => $id, 'user_id' => $other->id]);
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['announcement_id' => $id, 'user_id' => $inactive->id]);
        $this->put('/tasks/'.$task->id.'/complete', ['notify_roles' => true])->assertRedirect();
        $this->assertDatabaseCount('workspace_announcements', 1);
    }

    public function test_post_completion_permission_can_be_revoked_without_unlocking_other_phases(): void
    {
        $user = $this->account('designer');
        $client = Client::create(['name' => 'Post fixture', 'is_active' => true]);
        $task = $this->task($user, $client);
        $permission = Permission::where('slug', 'workspace-post-complete')->firstOrFail();
        $role = $user->roles()->first();
        $this->assertTrue($user->canCompleteWorkspaceTask($task, 'post'));
        $this->assertFalse($user->canCompleteWorkspaceTask($task, 'prepare'));
        $role->permissions()->detach($permission);
        $this->actingAs($user)->put('/tasks/'.$task->id.'/complete')->assertForbidden();
        $role->permissions()->attach($permission);
        $this->put('/tasks/'.$task->id.'/complete')->assertRedirect();
        $this->assertSame('completed', $task->fresh()->status);
    }

    public function test_shared_password_vault_is_admin_managed_and_staff_read_only(): void
    {
        $admin = $this->account('super-admin');
        $secondAdmin = $this->account('super-admin');
        $staff = $this->account('viola-staff');
        $secondStaff = $this->account('viola-staff');
        $privateId = DB::table('workspace_passwords')->insertGetId(['user_id' => $staff->id, 'encrypted_data' => \Illuminate\Support\Facades\Crypt::encryptString(json_encode(['name' => 'Private fixture'])), 'created_at' => now(), 'updated_at' => now()]);
        $this->actingAs($admin)->postJson('/workspace/passwords', ['name' => 'Team fixture', 'email' => 'fixture@example.com', 'password' => 'fixture-secret'])->assertOk();
        $item = $this->getJson('/workspace/passwords')->assertHeader('Cache-Control', 'no-store, private')->assertJsonCount(1, 'items')->assertJsonPath('items.0.createdBy', $admin->name)->json('items.0');
        $this->assertStringNotContainsString('fixture-secret', DB::table('workspace_passwords')->where('id', $item['id'])->value('encrypted_data'));
        foreach ([$staff, $secondStaff] as $reader) {
            $reader->permissions()->attach(Permission::firstOrCreate(['slug' => 'workspace-passwords-manage'], ['name' => 'Legacy grant']));
            $this->actingAs($reader)->getJson('/workspace/passwords')->assertJsonPath('items.0.password', 'fixture-secret')->assertJsonCount(1, 'items');
            $this->postJson('/workspace/passwords', ['name' => 'Denied'])->assertForbidden();
            $this->postJson('/workspace/passwords', ['id' => $item['id'], 'name' => 'Denied'])->assertForbidden();
            $this->postJson('/workspace/passwords', ['id' => $item['id'], 'delete' => true])->assertForbidden();
        }
        $this->actingAs($secondAdmin)->postJson('/workspace/passwords', ['id' => $item['id'], 'name' => 'Updated team fixture'])->assertOk();
        $this->getJson('/workspace/passwords')->assertJsonPath('items.0.createdBy', $admin->name);
        $this->postJson('/workspace/passwords', ['id' => $privateId, 'delete' => true])->assertNotFound();
        $this->postJson('/workspace/passwords', ['id' => $item['id'], 'delete' => true])->assertOk();
        $this->actingAs($staff)->getJson('/workspace/passwords')->assertJsonCount(0, 'items');
        $staff->roles()->detach();
        $this->getJson('/workspace/passwords')->assertForbidden();
    }

    public function test_report_directory_requires_current_permission_and_business_assignment(): void
    {
        $client = Client::create(['name' => 'Report fixture', 'is_active' => true, 'report_studio_id' => 'report-fixture']);
        $client->forceFill(['report_studio_id' => 'report-fixture'])->save();
        $user = $this->account('client', $client);
        $permission = Permission::where('slug', 'workspace-reports-view')->firstOrFail();
        $role = $user->roles()->first();
        $this->actingAs($user)->getJson('/workspace/report-clients')->assertExactJson(['ids' => ['report-fixture']]);
        $role->permissions()->detach($permission);
        $this->getJson('/workspace/report-clients')->assertForbidden();
        $role->permissions()->attach($permission);
        $user->update(['client_id' => null]);
        $this->getJson('/workspace/report-clients')->assertExactJson(['ids' => []]);
    }

    public function test_report_name_matching_respects_scope_and_manual_revocation(): void
    {
        $mine = Client::create(['name' => 'Named  Business', 'is_active' => true]);
        $theirs = Client::create(['name' => 'Other Business', 'is_active' => true]);
        $theirs->forceFill(['report_studio_id' => 'reserved-report'])->save();
        $owner = $this->account('client', $mine);
        $endpoint = '/workspace/report-clients?include_match_candidates=1';

        $this->actingAs($owner)->getJson($endpoint)
            ->assertJsonPath('names', ['named business'])
            ->assertJsonPath('ids', [])
            ->assertJsonPath('reserved', [hash('sha256', 'reserved-report')]);

        $duplicate = Client::create(['name' => 'NAMED BUSINESS', 'is_active' => false]);
        $this->getJson($endpoint)->assertJsonPath('names', []);
        $duplicate->update(['name' => 'Renamed Business']);

        $this->actingAs($this->account('super-admin'))
            ->put('/clients/'.$mine->id.'/report-link', ['report_studio_id' => null])->assertSessionHasNoErrors();
        $this->actingAs($owner)->getJson($endpoint)->assertJsonPath('names', [])->assertJsonPath('ids', []);
    }

    public function test_spaces_role_permission_can_be_granted_and_revoked(): void
    {
        $user = $this->account('content-writer');
        $permission = Permission::firstOrCreate(['slug' => 'workspace-spaces'], ['name' => 'Access Spaces']);
        $role = $user->roles()->first();
        $role->permissions()->detach($permission);
        $this->actingAs($user)->get('/spaces')->assertForbidden();
        $role->permissions()->attach($permission);
        $this->get('/spaces')->assertOk();
        $this->post('/spaces', ['name' => 'Permission fixture'])->assertRedirect();
        $space = \App\Models\Space::where('name', 'Permission fixture')->firstOrFail();
        $role->permissions()->detach($permission);
        $this->get('/spaces/'.$space->id)->assertForbidden();
        $this->put('/spaces/'.$space->id, ['name' => 'Denied'])->assertForbidden();
        $this->post('/spaces/'.$space->id.'/nodes', ['kind' => 'text', 'x' => 0, 'y' => 0])->assertForbidden();
        $this->assertSame('Permission fixture', $space->fresh()->name);
    }

    public function test_search_is_always_on_for_active_users_only(): void
    {
        $user = $this->account('designer');
        $this->actingAs($user)->getJson('/workspace/search?q=Fixture')->assertOk();
        $permission = Permission::where('slug', 'workspace-search')->firstOrFail();
        $user->roles()->first()->permissions()->detach($permission);
        // Search is always on for active users (it only finds what the user may already see).
        $this->getJson('/workspace/search?q=Fixture')->assertOk();
        $user->update(['is_active' => false]);
        $this->getJson('/workspace/search?q=Fixture')->assertUnauthorized();
        $user->update(['is_active' => true]);
        $this->actingAs($user->fresh());
        $user->roles()->first()->permissions()->attach($permission);
        $this->getJson('/workspace/search?q=Fixture')->assertOk();
    }

    public function test_notes_are_always_on_and_private_per_user(): void
    {
        Storage::fake('local');
        $user = $this->account('designer');
        $this->actingAs($user)->getJson('/workspace/notes')->assertOk();
        $permission = Permission::where('slug', 'workspace-notes')->firstOrFail();
        $user->roles()->first()->permissions()->detach($permission);
        $this->getJson('/workspace/notes')->assertOk();
        // Notes are private: another person never sees this user's notes or attachments.
        $this->postJson('/workspace/notes', ['notes' => [['id' => (string) \Illuminate\Support\Str::uuid(), 'title' => 'Mine only', 'body' => '', 'updatedAt' => now()->toIso8601String()]]])->assertOk();
        $other = $this->account('designer');
        $this->actingAs($other)->getJson('/workspace/notes')->assertOk()->assertDontSee('Mine only');
        $this->actingAs($user);
    }

    public function test_fonts_remain_super_admin_only_and_passwords_follow_role_grants(): void
    {
        Storage::fake('local');
        $owner = $this->account('client');
        foreach (['workspace-fonts' => '/workspace/fonts', 'workspace-passwords-add' => '/workspace/passwords'] as $slug => $url) {
            $permission = Permission::firstOrCreate(['slug' => $slug], ['name' => $slug]);
            $role = $owner->roles()->first();
            $this->actingAs($owner)->getJson($url)->assertForbidden();
            $role->permissions()->attach($permission);
            $this->getJson($url)->assertForbidden();
            $role->permissions()->detach($permission);
            $this->getJson($url)->assertForbidden();
        }
    }

    public function test_inspiration_grants_and_revocation_take_effect_without_changing_ownership(): void
    {
        Storage::fake('local');
        $owner = $this->account('client');
        $other = $this->account('designer');
        $permission = Permission::where('slug', 'workspace-inspiration')->firstOrFail();
        $this->actingAs($owner)->getJson('/workspace/inspiration')->assertForbidden();
        $owner->roles()->first()->permissions()->attach($permission);
        $this->postJson('/workspace/inspiration', ['items' => [], 'categories' => [['id' => 'custom-owner', 'name' => 'Owner']]])->assertOk();
        $this->actingAs($other)->getJson('/workspace/inspiration')->assertOk()->assertJsonPath('board', null);
        $owner->roles()->first()->permissions()->detach($permission);
        $this->actingAs($owner)->getJson('/workspace/inspiration')->assertForbidden();
    }

    public function test_asset_capabilities_are_editable_without_expanding_business_scope(): void
    {
        Storage::fake('local');
        $client = Client::create(['name' => 'Assigned', 'is_active' => true]);
        $other = Client::create(['name' => 'Unassigned', 'is_active' => true]);
        $user = $this->account('designer');
        $user->workspaceClientAssignments()->attach($client);
        $upload = Permission::firstOrCreate(['slug' => 'workspace-assets-upload'], ['name' => 'Upload assets']);
        $payload = fn () => ['category' => 'Brief', 'file' => UploadedFile::fake()->create('brief.pdf', 1)];
        $this->actingAs($user)->post('/clients/'.$client->id.'/assets', $payload())->assertForbidden();
        $user->roles()->first()->permissions()->attach($upload);
        $this->post('/clients/'.$client->id.'/assets', $payload())->assertSessionHasNoErrors();
        $this->assertDatabaseCount('workspace_client_assets', 1);
        $this->post('/clients/'.$other->id.'/assets', $payload())->assertForbidden();
        $user->roles()->first()->permissions()->detach($upload);
        $this->post('/clients/'.$client->id.'/assets', $payload())->assertForbidden();
    }

    public function test_client_record_permission_grants_do_not_override_restricted_roles(): void
    {
        $client = Client::create(['name' => 'Protected business', 'is_active' => true]);
        $grants = collect(['create-clients', 'edit-clients', 'delete-clients'])->map(fn ($slug) => Permission::firstOrCreate(['slug' => $slug], ['name' => $slug])->id);
        foreach (['designer', 'production-team', 'client'] as $slug) {
            $user = $this->account($slug, $slug === 'client' ? $client : null);
            $user->permissions()->sync($grants);
            $this->actingAs($user)->post('/clients', [])->assertForbidden();
            $this->put('/clients/'.$client->id, ['name' => 'Denied'])->assertForbidden();
            $this->put('/clients/'.$client->id.'/monthly-targets', ['month' => now()->format('Y-m'), 'reels' => 999, 'posts' => 999, 'stories' => 999])->assertForbidden();
            $this->delete('/clients/'.$client->id)->assertForbidden();
        }
        $this->assertSame('Protected business', $client->fresh()->name);
        $this->assertDatabaseCount('client_monthly_targets', 0);
    }

    public function test_direct_permission_grants_cannot_unlock_user_or_role_administration(): void
    {
        $target = $this->account('client');
        $role = Role::where('slug', 'client')->firstOrFail();
        $grants = collect(['view-users', 'create-users', 'edit-users', 'delete-users', 'view-roles', 'create-roles', 'edit-roles', 'delete-roles'])
            ->map(fn ($slug) => Permission::firstOrCreate(['slug' => $slug], ['name' => $slug])->id);
        foreach (['designer', 'production-team', 'client'] as $slug) {
            $user = $this->account($slug);
            $user->permissions()->sync($grants);
            $this->actingAs($user)->get('/users')->assertForbidden();
            $this->get('/roles')->assertForbidden();
            $this->post('/users', [])->assertForbidden();
            $this->put('/users/'.$target->id, [])->assertForbidden();
            $this->delete('/users/'.$target->id)->assertForbidden();
            $this->post('/roles', [])->assertForbidden();
            $this->put('/roles/'.$role->id, [])->assertForbidden();
            $this->delete('/roles/'.$role->id)->assertForbidden();
        }
        $this->assertDatabaseHas('users', ['id' => $target->id]);
        $this->assertDatabaseHas('roles', ['id' => $role->id]);
    }

    public function test_staff_cannot_complete_unscheduled_posts_or_other_calendar_phases(): void
    {
        $client = Client::create(['name' => 'Phase fixture', 'is_active' => true]);
        foreach (['designer', 'production-team'] as $slug) {
            $user = $this->account($slug);
            $task = $this->task($user, $client);
            $task->update(['scheduled_date' => null, 'prepare_date' => now()->toDateString(), 'production_date' => now()->toDateString()]);
            $this->actingAs($user)->put('/tasks/'.$task->id.'/complete')->assertForbidden();
            $this->post('/tasks/'.$task->id.'/prepare')->assertForbidden();
            $this->post('/tasks/'.$task->id.'/produce')->assertForbidden();
            $this->assertNotSame('completed', $task->fresh()->status);
        }
    }

    public function test_all_roles_can_change_only_their_own_password_with_current_password_validation(): void
    {
        foreach (['super-admin', 'designer', 'production-team', 'client'] as $slug) {
            $user = $this->account($slug);
            $other = $this->account($slug);
            $user->update(['password' => \Illuminate\Support\Facades\Hash::make('FixtureCurrent123')]);
            $otherHash = $other->password;
            $this->actingAs($user)->put('/password', ['current_password' => 'wrong', 'password' => 'FixtureNext123', 'password_confirmation' => 'FixtureNext123'])->assertSessionHasErrors('current_password');
            $this->assertTrue(\Illuminate\Support\Facades\Hash::check('FixtureCurrent123', $user->fresh()->password));
            $this->put('/password', ['current_password' => 'FixtureCurrent123', 'password' => 'FixtureNext123', 'password_confirmation' => 'FixtureNext123', 'user_id' => $other->id])->assertSessionHasNoErrors();
            $this->assertTrue(\Illuminate\Support\Facades\Hash::check('FixtureNext123', $user->fresh()->password));
            $this->assertSame($otherHash, $other->fresh()->password);
        }
    }

    public function test_only_super_admin_can_save_and_download_font_versions(): void
    {
        Storage::fake('local');
        foreach (['super-admin'] as $slug) {
            $this->actingAs($this->account($slug));
            $id = $this->post('/workspace/fonts', ['name' => 'Fixture font',
                'original' => UploadedFile::fake()->createWithContent('original.ttf', 'original fixture'),
                'edited' => UploadedFile::fake()->createWithContent('edited.ttf', 'edited fixture')])->assertCreated()->json('id');
            $this->get('/workspace/fonts/'.$id.'/original')->assertOk()->assertDownload('font.bin');
            $this->get('/workspace/fonts/'.$id.'/edited')->assertOk()->assertDownload('font.bin');
            $this->get('/workspace/fonts/'.$id.'/unknown')->assertNotFound();
            $this->getJson('/workspace/fonts')->assertOk()->assertJsonFragment(['id' => $id, 'name' => 'Fixture font']);
        }
        foreach (['client', 'designer', 'production-team', 'manager'] as $slug) {
            $this->actingAs($this->account($slug))->get('/workspace/fonts/'.$id.'/edited')->assertForbidden();
            $this->post('/workspace/fonts', ['name' => 'Denied'])->assertForbidden();
        }
    }

    public function test_production_uploads_all_asset_categories_but_cannot_modify_client_records(): void
    {
        Storage::fake('local');
        $client = Client::create(['name' => 'Asset business', 'is_active' => true]);
        $other = Client::create(['name' => 'Other asset business', 'is_active' => true]);
        $user = $this->account('production-team');
        $user->workspaceClientAssignments()->attach($client);
        $path = '/clients/'.$client->id.'/assets';
        foreach (['Brief' => 'brief.pdf', 'Logos' => 'logo.png', 'Fonts' => 'font.ttf', 'Brand Assets' => 'brand.zip', 'Video Outro' => 'outro.mp4'] as $category => $name) {
            $this->actingAs($user)->post($path, ['category' => $category, 'file' => UploadedFile::fake()->create($name, 1)])->assertSessionHasNoErrors();
            $this->assertDatabaseHas('workspace_client_assets', ['client_id' => $client->id, 'category' => $category, 'name' => $name]);
        }
        $this->post('/clients/'.$other->id.'/assets', ['category' => 'Brief', 'file' => UploadedFile::fake()->create('brief.pdf', 1)])->assertForbidden();
        $this->post($path, ['category' => 'Unknown', 'file' => UploadedFile::fake()->create('brief.pdf', 1)])->assertSessionHasErrors('category');
        $this->post($path, ['category' => 'Brief', 'file' => UploadedFile::fake()->create('script.php', 1)])->assertSessionHasNoErrors();
        $this->put('/clients/'.$client->id, ['name' => 'Changed'])->assertForbidden();
        $this->delete('/clients/'.$client->id)->assertForbidden();
        $this->assertSame('Asset business', $client->fresh()->name);
        $this->assertDatabaseCount('workspace_client_assets', 6);
    }

    public function test_profile_updates_cannot_change_roles_or_another_account(): void
    {
        $other = $this->account('client');
        foreach (['super-admin', 'designer', 'production-team', 'client'] as $slug) {
            $user = $this->account($slug);
            $this->actingAs($user)->patchJson('/profile', ['name' => 'Updated profile', 'email' => $user->email, 'phone' => '12345',
                'id' => $other->id, 'is_active' => false, 'client_id' => 999, 'roles' => ['super-admin']])->assertOk();
            $this->assertSame('Updated profile', $user->fresh()->name);
            $this->assertSame('12345', $user->fresh()->phone);
            $this->assertTrue((bool) $user->fresh()->is_active);
            $this->assertNull($user->fresh()->client_id);
            $this->assertSame([$slug], $user->roles()->pluck('slug')->all());
        }
        $this->assertNotSame('Updated profile', $other->fresh()->name);
    }

    public function test_production_can_append_dated_recordings_when_the_monthly_plan_is_full(): void
    {
        $user = $this->account('production-team');
        $user->permissions()->attach(Permission::firstOrCreate(['slug' => 'fill-production-team'], ['name' => 'Fill production']));
        $client = Client::create(['name' => 'Recording fixture', 'is_active' => true, 'monthly_reels' => 1]);
        $payload = ['month' => now()->format('Y-m'), 'recording_name' => 'First recording', 'recorded_at' => now()->toDateString(), 'editing' => false, 'posted' => false, 'cancelled' => false, 'version' => 0];
        $path = '/production-team/'.$client->id.'/entries';
        $this->actingAs($user)->post($path, $payload)->assertSessionHasNoErrors();
        $payload['recording_name'] = 'Second recording';
        $this->post($path, $payload)->assertSessionHasNoErrors();
        $plan = \App\Models\ProductionPlan::where('client_id', $client->id)->firstOrFail();
        $this->assertSame(2, $plan->rowCount());
        $this->assertSame(['First recording', 'Second recording'], $plan->entries()->orderBy('position')->pluck('recording_name')->all());
        $this->assertSame(now()->toDateString(), $plan->entries()->where('position', 2)->firstOrFail()->recorded_at->toDateString());
        $payload['recorded_at'] = 'invalid';
        $this->post($path, $payload)->assertSessionHasErrors('recorded_at');
        $this->assertSame(2, $plan->entries()->count());
        $this->actingAs($this->account('designer'))->post($path, $payload)->assertForbidden();
        $this->actingAs($this->account('client'))->post($path, $payload)->assertForbidden();
    }

    public function test_every_role_can_update_its_own_avatar_using_the_workspace_json_api(): void
    {
        Storage::fake('public');
        foreach (['super-admin', 'designer', 'production-team', 'client'] as $slug) {
            $user = $this->account($slug);
            Storage::disk('public')->put('avatars/old-'.$user->id.'.png', 'old photo');
            $user->update(['avatar' => 'avatars/old-'.$user->id.'.png']);
            $this->actingAs($user)->post('/profile/avatar', ['avatar' => UploadedFile::fake()->image('photo.png')], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('ok', true);
            Storage::disk('public')->assertExists($user->fresh()->avatar);
            Storage::disk('public')->assertMissing('avatars/old-'.$user->id.'.png');
        }
    }

    public function test_every_role_has_a_personal_notification_inbox_and_read_controls(): void
    {
        $admin = $this->account('super-admin');
        $users = [$admin, $this->account('designer'), $this->account('production-team'), $this->account('client')];
        $id = DB::table('workspace_announcements')->insertGetId(['created_by' => $admin->id, 'request_id' => (string) \Illuminate\Support\Str::uuid(), 'title' => 'Fixture notice', 'body' => 'Personal inbox check', 'audience' => 'everyone', 'sound' => 'silent', 'recipient_count' => count($users), 'created_at' => now(), 'updated_at' => now()]);
        foreach ($users as $user) {
            DB::table('workspace_announcement_recipients')->insert(['announcement_id' => $id, 'user_id' => $user->id, 'created_at' => now(), 'updated_at' => now()]);
        }
        foreach ($users as $user) {
            $this->actingAs($user)->getJson('/workspace/notifications/inbox')->assertOk()->assertJsonCount(1, 'items')->assertJsonPath('unreadCount', 1);
            $this->postJson('/workspace/notifications/read', ['id' => $id])->assertOk();
            $this->getJson('/workspace/notifications/inbox')->assertJsonPath('unreadCount', 0);
            $this->postJson('/workspace/notifications/read-all')->assertOk();
        }
        $outsider = $this->account('client');
        $this->actingAs($outsider)->getJson('/workspace/notifications/inbox?user_id='.$admin->id)->assertOk()->assertJsonCount(0, 'items');
        $this->postJson('/workspace/notifications/read', ['id' => $id])->assertOk();
        $this->assertDatabaseMissing('workspace_announcement_recipients', ['announcement_id' => $id, 'user_id' => $outsider->id]);
    }

    public function test_spaces_denies_designers_production_and_clients_even_with_permission(): void
    {
        $space = \App\Models\Space::create(['name' => 'Restricted canvas']);
        foreach (['designer', 'production-team', 'viola-staff', 'client'] as $slug) {
            $user = $this->account($slug);
            $permission = Permission::firstOrCreate(['slug' => 'workspace-spaces'], ['name' => 'Spaces']);
            $user->permissions()->syncWithoutDetaching([$permission->id]);
            // Viola Staff have Spaces built in; designers, production and clients stay blocked even with the switch.
            if ($slug === 'viola-staff') {
                $this->actingAs($user)->get('/spaces/'.$space->id)->assertOk();
                continue;
            }
            $this->actingAs($user)->get('/spaces/'.$space->id)->assertForbidden();
            $this->post('/spaces', ['name' => 'Denied'])->assertForbidden();
        }
    }

    public function test_explicit_business_assignments_work_without_tasks_and_revocation_is_immediate(): void
    {
        $one = Client::create(['name' => 'Assigned Alpha', 'is_active' => true, 'print_primary_color' => '#4F3322', 'print_accent_color' => '#FFF2E9']);
        $two = Client::create(['name' => 'Assigned Beta', 'is_active' => true]);
        $inactive = Client::create(['name' => 'Inactive business', 'is_active' => false]);
        foreach (['designer', 'production-team', 'client'] as $slug) {
            $user = $this->account($slug);
            $user->workspaceClientAssignments()->sync([$one->id, $two->id, $inactive->id]);
            $response = $this->actingAs($user)->getJson('/workspace/clients')->assertOk()->assertJsonCount(2, 'clients');
            $this->assertEqualsCanonicalizing([(string) $one->id, (string) $two->id], array_column($response->json('clients'), 'id'));
            $this->assertSame(['main' => '#4F3322', 'accent' => '#FFF2E9'], collect($response->json('clients'))->firstWhere('id', (string) $one->id)['colors']);
            $this->get('/clients/'.$one->id)->assertOk();
            $this->get('/clients/'.$inactive->id)->assertForbidden();
            $user->workspaceClientAssignments()->detach($one->id);
            $this->getJson('/workspace/clients')->assertOk()->assertJsonCount(1, 'clients')->assertJsonPath('clients.0.id', (string) $two->id);
            $this->get('/clients/'.$one->id)->assertForbidden();
        }
    }

    public function test_viola_ai_shows_the_whole_team_every_active_client_and_nobody_else(): void
    {
        $own = Client::create(['name' => 'Own business', 'is_active' => true]);
        Client::create(['name' => 'Other business', 'is_active' => true]);
        Client::create(['name' => 'Inactive business', 'is_active' => false]);
        foreach (['designer', 'production-team', 'content-writer', 'viola-staff', 'manager', 'super-admin'] as $slug) {
            $this->actingAs($this->account($slug))->getJson('/workspace/clients?for=ai')->assertOk()->assertJsonCount(2, 'clients');
        }
        $this->actingAs($this->account('designer'))->getJson('/workspace/clients')->assertOk()->assertJsonCount(0, 'clients');
        $this->actingAs($this->account('client', $own))->getJson('/workspace/clients?for=ai')->assertOk()->assertJsonCount(1, 'clients')->assertJsonPath('clients.0.id', (string) $own->id);
        // Bio Link is for super admins and managers; "accounts" says who gets the monthly summary.
        foreach (['manager', 'super-admin'] as $slug) $this->actingAs($this->account($slug))->getJson('/workspace/clients?for=bio')->assertOk()->assertJsonCount(2, 'clients')->assertJsonStructure(['clients' => [['accounts']]]);
        $this->actingAs($this->account('designer'))->getJson('/workspace/clients?for=bio')->assertOk()->assertJsonCount(0, 'clients');
        $blocked = $this->account('designer');
        $blocked->roles()->attach(Role::firstOrCreate(['slug' => 'ai-no-client-info'], ['name' => 'AI: no client information']));
        $this->actingAs($blocked)->getJson('/workspace/clients?for=ai')->assertOk()->assertJsonCount(0, 'clients');
    }

    public function test_every_role_can_manage_only_its_own_notes(): void
    {
        Storage::fake('local');
        $accounts = [];
        foreach (['super-admin', 'designer', 'production-team', 'client'] as $slug) {
            $user = $accounts[] = $this->account($slug);
            $note = ['id' => (string) \Illuminate\Support\Str::uuid(), 'title' => $slug, 'body' => 'Private note', 'updatedAt' => now()->toISOString()];
            $this->actingAs($user)->getJson('/workspace/notes')->assertOk()->assertJsonPath('notes', []);
            $this->postJson('/workspace/notes', ['notes' => [$note]])->assertOk();
            $this->getJson('/workspace/notes?user_id=999')->assertOk()->assertJsonCount(1, 'notes')->assertJsonPath('notes.0.title', $slug);
            $note['body'] = 'Edited note';
            $this->postJson('/workspace/notes', ['notes' => [$note]])->assertOk();
            $this->getJson('/workspace/notes')->assertJsonPath('notes.0.body', 'Edited note');
        }
        foreach ($accounts as $user) {
            $this->actingAs($user)->getJson('/workspace/notes')->assertJsonPath('notes.0.title', $user->roles->first()->slug);
            $this->postJson('/workspace/notes', ['notes' => []])->assertOk();
            $this->getJson('/workspace/notes')->assertJsonPath('notes', []);
        }
    }

    public function test_password_vault_denies_other_roles_and_inactive_accounts(): void
    {
        foreach (['manager', 'designer', 'production-team', 'client'] as $slug) {
            $user = $this->account($slug);
            $this->actingAs($user)->getJson('/workspace/passwords')->assertForbidden();
            $this->postJson('/workspace/passwords', ['name' => 'Denied'])->assertForbidden();
        }
        $inactive = $this->account('super-admin');
        $inactive->update(['is_active' => false]);
        $this->actingAs($inactive)->getJson('/workspace/passwords')->assertUnauthorized();
    }

    public function test_staff_inspiration_is_personal_and_supports_categories_images_and_deletion(): void
    {
        Storage::fake('local');
        $designer = $this->account('designer');
        $production = $this->account('production-team');
        $owner = $this->account('client');
        $upload = $this->actingAs($designer)->postJson('/workspace/inspiration/images', [
            'image' => \Illuminate\Http\UploadedFile::fake()->image('reference.png'),
        ])->assertCreated();
        $imagePath = parse_url($upload->json('url'), PHP_URL_PATH);
        $imagePath = preg_replace('#^/clients-calendar#', '', $imagePath);
        $this->get($imagePath)->assertOk();
        $this->get($imagePath.'?thumbnail=1')->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->actingAs($production)->get($imagePath)->assertNotFound();
        $this->actingAs($owner)->get($imagePath)->assertForbidden();
        $board = ['categories' => [['id' => 'custom-brand', 'name' => 'Brand']],
            'items' => [['id' => 'reference', 'title' => 'Reference', 'category' => 'custom-brand',
                'imageUrl' => 'data:image/png;base64,'.base64_encode('fixture')]]];
        $this->actingAs($designer)->postJson('/workspace/inspiration', $board)->assertOk();
        $board['items'][0]['author'] = ['id' => (string) $designer->id, 'name' => $designer->name, 'avatar' => $designer->avatar_url];
        $this->getJson('/workspace/inspiration')->assertOk()->assertJsonPath('board.items', $board['items'])->assertJsonPath('board.categories', $board['categories']);
        $this->actingAs($production)->getJson('/workspace/inspiration')->assertOk()->assertJsonPath('board', null);
        $this->postJson('/workspace/inspiration', $board)->assertOk();
        $this->actingAs($designer)->postJson('/workspace/inspiration', ['items' => [], 'categories' => []])->assertOk();
        $this->getJson('/workspace/inspiration')->assertJsonPath('board.items', []);
        $board['items'][0]['author'] = ['id' => (string) $production->id, 'name' => $production->name, 'avatar' => $production->avatar_url];
        $this->actingAs($production)->getJson('/workspace/inspiration')->assertJsonPath('board.items', $board['items'])->assertJsonPath('board.categories', $board['categories']);
        $board['items'][0]['imageUrl'] = 'javascript:alert(1)';
        $this->postJson('/workspace/inspiration', $board)->assertUnprocessable()->assertJsonValidationErrors('items.0.imageUrl');
        $this->actingAs($owner)->postJson('/workspace/inspiration', ['items' => [], 'categories' => []])->assertForbidden();
        $this->getJson('/workspace/inspiration')->assertForbidden();
    }

    private function account(string $slug, ?Client $client = null): User
    {
        $user = User::factory()->create(['client_id' => $client?->id, 'is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]));
        $reports = Permission::firstOrCreate(['slug' => 'workspace-reports-view'], ['name' => 'View assigned reports']);
        $user->roles()->first()->permissions()->syncWithoutDetaching([$reports->id]);
        $search = Permission::firstOrCreate(['slug' => 'workspace-search'], ['name' => 'Search assigned data']);
        $user->roles()->first()->permissions()->syncWithoutDetaching([$search->id]);
        $notes = Permission::firstOrCreate(['slug' => 'workspace-notes'], ['name' => 'Manage own notes']);
        $user->roles()->first()->permissions()->syncWithoutDetaching([$notes->id]);
        if (in_array($slug, ['viola-staff', 'manager'], true)) {
            $permission = Permission::firstOrCreate(['slug' => 'workspace-passwords-add'], ['name' => 'Passwords']);
            $user->roles()->first()->permissions()->syncWithoutDetaching([$permission->id]);
        }
        if (in_array($slug, ['designer', 'production-team'], true)) {
            foreach (['workspace-fonts', 'workspace-passwords-add', 'workspace-spaces', 'workspace-post-complete'] as $capability) {
                $permission = Permission::firstOrCreate(['slug' => $capability], ['name' => $capability]);
                $user->roles()->first()->permissions()->syncWithoutDetaching([$permission->id]);
            }
            $inspiration = Permission::firstOrCreate(['slug' => 'workspace-inspiration'], ['name' => 'Manage inspiration']);
            $user->roles()->first()->permissions()->syncWithoutDetaching([$inspiration->id]);
        }
        $download = Permission::firstOrCreate(['slug' => 'workspace-assets-download'], ['name' => 'Download assets']);
        $user->roles()->first()->permissions()->syncWithoutDetaching([$download->id]);
        if ($slug === 'production-team') {
            $upload = Permission::firstOrCreate(['slug' => 'workspace-assets-upload'], ['name' => 'Upload assets']);
            $user->roles()->first()->permissions()->syncWithoutDetaching([$upload->id]);
        }
        return $user;
    }

    private function task(User $assignee, Client $client): Task
    {
        $type = WorkType::firstOrCreate(['slug' => 'posting'], ['name' => 'Posting', 'color' => '#777777']);
        return Task::create(['client_id' => $client->id, 'user_id' => $assignee->id, 'created_by' => $assignee->id,
            'work_type_id' => $type->id, 'scheduled_date' => now()->toDateString(), 'notes' => 'Private task notes']);
    }

    public function test_roles_have_scoped_client_and_calendar_access_and_cannot_escalate_task_permissions(): void
    {
        $one = Client::create(['name' => 'Fixture Alpha', 'is_active' => true]);
        $two = Client::create(['name' => 'Fixture Beta', 'is_active' => true]);
        $designer = $this->account('designer');
        $production = $this->account('production-team');
        $owner = $this->account('client', $one);
        $admin = $this->account('super-admin');
        $first = $this->task($designer, $one);
        $second = $this->task($production, $two);
        $designer->permissions()->attach(Permission::firstOrCreate(['slug' => 'edit-tasks'], ['name' => 'Edit tasks']));

        foreach ([[$designer, $one, $two, $first, $second], [$production, $two, $one, $second, $first]] as [$user, $allowed, $denied, $ownTask, $otherTask]) {
            $this->actingAs($user)->getJson('/workspace/clients')->assertOk()->assertJsonCount(1, 'clients')->assertJsonPath('clients.0.id', (string) $allowed->id);
            $this->getJson('/workspace/search?q='.urlencode($denied->name))->assertOk()->assertJsonCount(0, 'items');
            $this->get('/clients/'.$denied->id)->assertForbidden();
            $this->get('/calendar?user_id='.$otherTask->user_id)->assertOk()->assertDontSee($denied->name);
            $this->put('/tasks/'.$otherTask->id.'/complete')->assertForbidden();
            // An admin-granted "Edit tasks" switch is honoured for the user's own task.
            $this->put('/tasks/'.$ownTask->id, ['notes' => 'Changed'])->assertStatus($user->is($designer) ? 302 : 403);
            $this->post('/tasks/'.$ownTask->id.'/prepare')->assertForbidden();
            $this->put('/tasks/'.$ownTask->id.'/complete', ['notes' => 'Changed'])->assertSessionHasNoErrors();
            $this->assertSame('completed', $ownTask->fresh()->status);
            $this->assertSame('Private task notes', $ownTask->fresh()->notes);
            $this->get('/spaces')->assertForbidden();
            $this->delete('/profile')->assertForbidden();
        }
        $this->actingAs($production);
        $today = $this->get('/dashboard')->assertOk()->viewData('page')['props']['todayTasks'];
        $this->assertSame([$second->id, $first->id], array_column($today, 'id'));

        $this->actingAs($owner)->getJson('/workspace/clients')->assertOk()->assertJsonCount(1, 'clients')->assertJsonPath('clients.0.id', (string) $one->id);
        $this->getJson('/workspace/search?q='.urlencode($one->name))->assertOk()->assertJsonCount(2, 'items');
        $this->get('/spaces')->assertForbidden();
        $this->get('/clients/'.$one->id)->assertOk()->assertDontSee('Private task notes');
        $this->get('/clients/'.$two->id)->assertForbidden();
        $this->put('/tasks/'.$first->id.'/complete')->assertForbidden();
        foreach (['inspiration', 'passwords', 'fonts', 'attendance/today'] as $tool) {
            $this->getJson('/workspace/'.$tool)->assertForbidden();
        }
        $this->getJson('/workspace/notes')->assertOk();
        $this->getJson('/workspace/notifications/inbox')->assertOk();
        $this->delete('/profile')->assertForbidden();
        $this->actingAs($admin)->getJson('/workspace/clients')->assertOk()->assertJsonCount(2, 'clients');
    }

    public function test_staff_asset_access_and_client_folder_isolation(): void
    {
        Storage::fake('local');
        $own = Client::create(['name' => 'Own vault fixture', 'is_active' => true]);
        $other = Client::create(['name' => 'Other vault fixture', 'is_active' => true]);
        $staff = $this->account('viola-staff');
        $staff->roles()->first()->permissions()->detach();
        $owner = $this->account('client', $own);
        $owner->roles()->attach(Role::where('slug', 'viola-staff')->firstOrFail());
        Storage::disk('local')->put('fixtures/asset.txt', 'Fixture contents');
        $asset = DB::table('workspace_client_assets')->insertGetId([
            'client_id' => $other->id, 'category' => 'Brief', 'name' => 'asset.txt',
            'path' => 'fixtures/asset.txt', 'created_at' => now(), 'updated_at' => now(),
        ]);
        $path = '/clients/'.$other->id;
        $this->actingAs($staff)->get('/clients')->assertOk()->assertSee($own->name)->assertSee($other->name);
        $this->get($path)->assertOk();
        $this->get($path.'/assets/'.$asset)->assertOk()->assertDownload('asset.txt');
        $this->delete($path.'/assets/'.$asset)->assertForbidden();
        $this->actingAs($owner)->get('/clients')->assertOk()->assertSee($own->name)->assertDontSee($other->name);
        $this->get('/clients/'.$own->id)->assertOk();
        $this->get($path)->assertForbidden();
        $this->get($path.'/assets/'.$asset)->assertForbidden();
        $staff->update(['is_active' => false]);
        $this->actingAs($staff)->get($path.'/assets/'.$asset)->assertRedirect();
    }

    public function test_client_asset_notes_and_links_respect_asset_permissions(): void
    {
        $client = Client::create(['name' => 'Asset entries', 'is_active' => true]);
        $otherClient = Client::create(['name' => 'Other client', 'is_active' => true]);
        $owner = $this->account('client', $client);
        $otherOwner = $this->account('client', $otherClient);
        $admin = $this->account('super-admin');
        $clientPath = '/clients/'.$client->id;
        $entriesPath = $clientPath.'/assets/entries';
        $note = ['category' => 'Notes', 'name' => 'Project direction', 'content' => 'Use the approved color palette.'];
        $link = ['category' => 'Links', 'name' => 'Reference', 'content' => 'https://example.com/reference'];

        $this->actingAs($owner)->postJson($entriesPath, $note)->assertForbidden();
        $this->actingAs($admin)->postJson($entriesPath, array_replace($link, ['content' => 'javascript:alert(1)']))
            ->assertUnprocessable()->assertJsonValidationErrors('content');
        $this->post($entriesPath, $note)->assertSessionHasNoErrors();
        $this->post($entriesPath, $link)->assertSessionHasNoErrors();
        $this->post($entriesPath, ['category' => 'Links', 'content' => 'https://example.com/untitled'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('workspace_client_assets', ['client_id' => $client->id, 'name' => 'example.com', 'content' => 'https://example.com/untitled']);
        $this->assertDatabaseHas('workspace_client_assets', $note + ['client_id' => $client->id]);
        $this->assertDatabaseHas('workspace_client_assets', $link + ['client_id' => $client->id]);
        $this->actingAs($owner)->get($clientPath)->assertOk()->assertSee($note['content']);
        $this->actingAs($otherOwner)->get($clientPath)->assertForbidden();

        $entryId = DB::table('workspace_client_assets')->where('client_id', $client->id)->value('id');
        $this->actingAs($owner)->delete($clientPath.'/assets/'.$entryId)->assertForbidden();
        $staff = $this->account('designer');
        $staff->permissions()->attach(Permission::firstOrCreate(['slug' => 'workspace-assets-upload'], ['name' => 'Upload assets']));
        $this->actingAs($staff)->delete($clientPath.'/assets/'.$entryId)->assertForbidden();
        $this->actingAs($admin)->get($clientPath.'/assets/'.$entryId)->assertNotFound();
        $this->delete($clientPath.'/assets/'.$entryId)->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('workspace_client_assets', ['id' => $entryId]);
    }

    public function test_asset_downloads_and_report_links_check_client_membership_on_direct_requests(): void
    {
        Storage::fake('local');
        $one = Client::create(['name' => 'Fixture Alpha', 'is_active' => true]);
        $two = Client::create(['name' => 'Fixture Beta', 'is_active' => true]);
        $designer = $this->account('designer');
        $production = $this->account('production-team');
        $owner = $this->account('client', $one);
        $otherOwner = $this->account('client', $two);
        $admin = $this->account('super-admin');
        $this->task($designer, $one);
        $this->task($production, $one);
        $path = '/clients/'.$one->id.'/assets';
        $upload = fn () => ['category' => 'Video Outro', 'file' => UploadedFile::fake()->create('outro.mp4', 20, 'video/mp4')];

        $this->actingAs($designer)->post($path, $upload())->assertForbidden();
        $this->actingAs($owner)->post($path, $upload())->assertForbidden();
        $this->actingAs($production)->post($path, $upload())->assertSessionHasNoErrors();
        $asset = DB::table('workspace_client_assets')->first();
        $this->get($path.'/'.$asset->id)->assertOk()->assertDownload('outro.mp4');
        $this->delete($path.'/'.$asset->id)->assertForbidden();
        $this->actingAs($designer)->get($path.'/'.$asset->id)->assertOk();
        $this->actingAs($owner)->get($path.'/'.$asset->id)->assertOk();
        $this->actingAs($otherOwner)->get($path.'/'.$asset->id)->assertForbidden();
        $this->get('/clients/'.$two->id.'/assets/'.$asset->id)->assertNotFound();

        $this->put('/clients/'.$two->id.'/report-link', ['report_studio_id' => 'fixture-beta'])->assertForbidden();
        $this->actingAs($admin)->put('/clients/'.$one->id.'/report-link', ['report_studio_id' => 'fixture-alpha'])->assertSessionHasNoErrors();
        $this->actingAs($owner)->getJson('/workspace/report-clients')->assertExactJson(['ids' => ['fixture-alpha']]);
        $this->actingAs($otherOwner)->getJson('/workspace/report-clients')->assertExactJson(['ids' => []]);
        $this->actingAs($admin)->delete($path.'/'.$asset->id)->assertSessionHasNoErrors();
        Storage::disk('local')->assertMissing($asset->path);
    }
}
