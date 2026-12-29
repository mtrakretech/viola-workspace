<?php

namespace Tests\Feature;

use App\Models\{BriefAttachment, BriefLink, BriefSubmission, Client, Role, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class WorkspaceSocialBriefTest extends TestCase
{
    use RefreshDatabase;

    private const LIST = '/workspace/social-briefs';

    private function person(string $role): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => $role]));

        return $user->fresh();
    }

    private function brief(array $values = []): BriefSubmission
    {
        $brief = BriefSubmission::createDraft();
        $brief->update($values + ['status' => 'submitted', 'business_name' => 'Example', 'data' => ['business_name' => 'Example'], 'submitted_at' => now()]);

        return $brief;
    }

    public function test_nobody_outside_sees_a_brief(): void
    {
        $brief = $this->brief();
        $this->getJson(self::LIST)->assertUnauthorized();
        $this->getJson(self::LIST.'/'.$brief->id)->assertUnauthorized();
        $this->actingAs(User::factory()->create(['is_active' => false]))->getJson(self::LIST)->assertForbidden();
    }

    public function test_the_staff_see_every_brief_and_only_a_super_admin_its_links(): void
    {
        $brief = $this->brief();
        $link = BriefLink::createForSubmission($brief, label: 'Campaign');
        $this->actingAs($this->person('designer'))->getJson(self::LIST)->assertOk()->assertJsonPath('briefs.0.id', $brief->id)->assertJsonMissingPath('briefs.0.data')->assertJsonMissingPath('briefs.0.draft_token');
        $this->getJson(self::LIST.'/'.$brief->id)->assertOk()->assertJsonPath('brief.data.business_name', 'Example')->assertJsonMissingPath('links')->assertJsonMissingPath('brief.draft_token');
        $this->actingAs($this->person('super-admin'))->getJson(self::LIST.'/'.$brief->id)->assertOk()->assertJsonPath('links.0.url', $link->shareUrl());
    }

    public function test_a_client_sees_only_their_own_business(): void
    {
        Storage::fake('local');
        $user = $this->person('client');
        $business = Client::create(['name' => 'Own business', 'monthly_reels' => 1, 'is_active' => true]);
        $user->update(['client_id' => $business->id]);
        $own = $this->brief(['client_id' => $business->id]);
        $other = $this->brief(['client_id' => Client::create(['name' => 'Other business', 'monthly_reels' => 1, 'is_active' => true])->id]);
        Storage::disk('local')->put('briefs/logo.txt', 'logo');
        $file = fn (BriefSubmission $brief) => BriefAttachment::create(['brief_submission_id' => $brief->id, 'field_key' => 'brand_files', 'disk' => 'local', 'path' => 'briefs/logo.txt', 'original_name' => 'logo.txt', 'mime_type' => 'text/plain', 'size' => 4]);
        [$mine, $theirs] = [$file($own), $file($other)];

        $this->actingAs($user)->getJson(self::LIST)->assertOk()->assertJsonCount(1, 'briefs')->assertJsonPath('briefs.0.id', $own->id);
        $this->getJson(self::LIST.'/'.$other->id)->assertNotFound();
        $this->get(self::LIST.'/'.$own->id.'/files/'.$mine->id)->assertOk()->assertDownload('logo.txt');
        $this->get(self::LIST.'/'.$other->id.'/files/'.$theirs->id)->assertNotFound();
        $this->get(self::LIST.'/'.$own->id.'/files/'.$theirs->id)->assertNotFound();
    }
}
