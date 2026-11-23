<?php

namespace Tests\Feature;

use App\Models\BriefLink;
use App\Models\BriefSubmission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SocialBriefIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_management_requires_workspace_permission(): void
    {
        $url = route('admin.submissions.index');
        $this->get($url)->assertRedirect();
        $user = User::factory()->create(['is_active' => true]);
        $this->actingAs($user)->get($url)->assertForbidden();
        $user->permissions()->attach(\App\Models\Permission::where('slug', 'manage-social-briefs')->firstOrFail());
        $this->actingAs($user->fresh())->get($url)->assertForbidden();
        $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $this->actingAs($user->fresh())->get($url)->assertOk()->assertSee('Client Briefs');
    }

    public function test_private_link_can_be_opened_without_workspace_login(): void
    {
        $submission = BriefSubmission::createDraft();
        $link = BriefLink::createForSubmission($submission, label: 'Test');
        $this->get($link->shareUrl())->assertOk()->assertSee('Client Creative Brief');
    }

    public function test_super_admin_can_create_a_protected_link_and_client_can_submit(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->permissions()->attach(\App\Models\Permission::where('slug', 'manage-social-briefs')->firstOrFail());
        $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        $expiry = now('Asia/Baghdad')->addDays(7)->startOfMinute();
        $this->actingAs($user)->post(route('admin.brief-links.store'), [
            'label' => 'Campaign', 'access_mode' => 'pin', 'access_code' => '123456', 'expires_at' => $expiry->format('Y-m-d\TH:i'),
        ])->assertRedirect();
        $link = BriefLink::firstOrFail();
        $this->assertSame($expiry->format('Y-m-d H:i'), $link->expires_at->setTimezone('Asia/Baghdad')->format('Y-m-d H:i'));
        $this->assertSame($user->id, $link->created_by);
        $token = $link->rawToken();
        $this->post(route('logout'));
        $this->patchJson(route('brief.drafts.update', $token), ['data' => []])->assertStatus(423);
        $this->post(route('brief.resume.unlock', $token), ['code' => '123456'])->assertRedirect();
        \Illuminate\Support\Facades\Storage::fake('local');
        $upload = $this->postJson(route('brief.attachments.store', $token), [
            'field_key' => 'brand_files',
            'file' => \Illuminate\Http\UploadedFile::fake()->create('brand.pdf', 12, 'application/pdf'),
        ])->assertSuccessful();
        $attachment = \App\Models\BriefAttachment::firstOrFail();
        \Illuminate\Support\Facades\Storage::disk('local')->assertExists($attachment->path);
        $this->get(route('brief.attachments.view', [$token, $attachment]))->assertOk();
        $this->postJson(route('brief.drafts.submit', $token), ['data' => [
            'business_name' => 'Example', 'industry' => 'Retail', 'email' => 'client@example.test',
            'final_review_confirmed' => true,
        ]])->assertOk()->assertJsonPath('status', 'submitted');
        $this->assertDatabaseHas('brief_submissions', ['id' => $link->brief_submission_id, 'status' => 'submitted']);
        $this->actingAs($user->fresh());
        $this->get(route('admin.submissions.show', $link->brief_submission_id))->assertOk();
        $this->get(route('admin.submissions.links', $link->brief_submission_id))->assertOk();
        $this->get(route('admin.submissions.print', $link->brief_submission_id))->assertOk();
        $this->get(route('admin.submissions.export.csv'))->assertOk();
        $this->get(route('admin.submissions.export'))->assertOk();
    }
}
