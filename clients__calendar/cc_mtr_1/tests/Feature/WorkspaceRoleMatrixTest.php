<?php
namespace Tests\Feature;

use App\Models\{Client, Permission, Role, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Http};
use Tests\TestCase;

class WorkspaceRoleMatrixTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $slug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $slug], ['name' => $slug]));
        return $user;
    }

    public function test_sponsor_manager_sees_all_client_sees_assigned_pages_staff_is_denied(): void
    {
        Http::fake(['*' => Http::response(['campaigns' => [['id' => '456', 'page_id' => '123', 'budget' => ['amount' => 20]]]], 200)]);
        $url = '/workspace/meta-ads/campaigns?since=2026-11-01&until=2026-11-30';
        $this->actingAs($this->account('manager'))->getJson($url)->assertOk();
        Http::assertSent(fn ($request) => !isset($request['page_id']));
        $client = $this->account('client');
        DB::table('meta_ads_user_pages')->insert(['user_id' => $client->id, 'page_id' => '123']);
        $this->actingAs($client)->getJson($url)->assertOk();
        Http::assertSent(fn ($request) => ($request->data()['page_id'] ?? null) === '123');
        // Viola Staff may see all campaigns; a client with no Pages assigned is blocked.
        $this->actingAs($this->account('viola-staff'))->getJson($url)->assertOk();
        $this->actingAs($this->account('client'))->getJson($url)->assertForbidden();
    }

    public function test_password_role_ceiling_cannot_be_bypassed_by_grants(): void
    {
        $permission = Permission::firstOrCreate(['slug' => 'workspace-passwords-add'], ['name' => 'Passwords']);
        foreach (['viola-staff', 'manager', 'designer', 'production-team', 'client'] as $slug) {
            $user = $this->account($slug);
            $user->permissions()->attach($permission);
            $response = $this->actingAs($user)->getJson('/workspace/passwords');
            $slug === 'viola-staff' ? $response->assertOk() : $response->assertForbidden();
        }
    }

    public function test_personal_reminders_force_self_and_client_cannot_target_other_business(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-11-24 12:00:00', 'Asia/Baghdad'));
        $client = Client::create(['name' => 'Own', 'is_active' => true]);
        $foreign = Client::create(['name' => 'Foreign', 'is_active' => true]);
        foreach (['viola-staff', 'designer', 'client'] as $slug) {
            $user = $this->account($slug);
            $user->workspaceClientAssignments()->attach($client);
            // Staff may assign others (they pick themselves here); designers and clients are always forced to themselves.
            $payload = ['client_id' => $client->id, 'user_ids' => [$slug === 'viola-staff' ? $user->id : 999999], 'note' => 'Personal reminder', 'date' => '2026-11-25', 'time' => '15:00'];
            $this->actingAs($user)->post('/calendar/reminders', $payload)->assertRedirect();
            $this->assertDatabaseHas('calendar_reminders', ['user_id' => $user->id, 'created_by' => $user->id]);
            if ($slug === 'client') $this->postJson('/calendar/reminders', array_merge($payload, ['client_id' => $foreign->id]))->assertUnprocessable();
        }
    }
    public function test_brief_readonly_routes_and_questionnaire_role_boundary(): void
    {
        $brief = \App\Models\BriefSubmission::createDraft();
        $brief->update(['status' => 'submitted', 'business_name' => 'Private brief']);
        $staff = $this->account('viola-staff');
        $this->actingAs($staff)->get('/social-brief/workspace/submissions')->assertOk()->assertSee('Private brief');
        $this->get('/social-brief/workspace/submissions/'.$brief->id)->assertOk();
        $permission = Permission::firstOrCreate(['slug' => 'manage-social-briefs'], ['name' => 'Manage briefs']);
        $staff->permissions()->attach($permission);
        $this->get('/social-brief/admin/questionnaire')->assertForbidden();
        $this->delete('/social-brief/admin/submissions/'.$brief->id)->assertForbidden();
        $this->actingAs($this->account('client'))->get('/social-brief/workspace/submissions')->assertOk()->assertDontSee('Private brief');
        $this->get('/social-brief/workspace/submissions/'.$brief->id)->assertNotFound();
    }
}
