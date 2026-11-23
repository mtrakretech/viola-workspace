<?php
namespace Tests\Feature;
use App\Models\{BriefSubmission, Client, Permission, Role, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkspaceReleaseTest extends TestCase
{
    use RefreshDatabase;
    public function test_release_defaults_preserve_existing_custom_permissions(): void
    {
        $role = Role::firstOrCreate(['slug'=>'manager'], ['name'=>'Manager']);
        $custom = Permission::firstOrCreate(['slug'=>'custom-release-test'], ['name'=>'Custom']);
        $role->permissions()->sync([$custom->id]);
        $this->seed(\Database\Seeders\WorkspaceReleaseRoleSeeder::class);
        $this->assertTrue($role->permissions()->whereKey($custom->id)->exists());
        foreach (['workspace-notes','workspace-attendance','workspace-passwords-add','view-production-team','fill-production-team','workspace-spaces'] as $slug) $this->assertTrue($role->permissions()->where('slug',$slug)->exists());
        $count=$role->permissions()->count();
        $this->seed(\Database\Seeders\WorkspaceReleaseRoleSeeder::class);
        $this->assertSame($count,$role->permissions()->count());
    }
    public function test_brief_business_link_change_and_revocation_are_immediate(): void
    {
        $one=Client::create(['name'=>'Alpha','is_active'=>true]);
        $two=Client::create(['name'=>'Beta','is_active'=>true]);
        $admin=User::factory()->create(['is_active'=>true]);
        $admin->roles()->attach(Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']));
        $owner=User::factory()->create(['is_active'=>true,'client_id'=>$one->id]);
        $owner->roles()->attach(Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
        $brief=BriefSubmission::createDraft(); $brief->update(['business_name'=>'Linked private brief']);
        $list='/social-brief/workspace/submissions'; $detail=$list.'/'.$brief->id;
        $link='/social-brief/admin/submissions/'.$brief->id.'/business';
        $this->actingAs($owner)->get($detail)->assertNotFound();
        $this->put($link,['client_id'=>$one->id])->assertForbidden();
        $this->actingAs($admin)->put($link,['client_id'=>$one->id])->assertRedirect();
        $this->actingAs($owner)->get($list)->assertOk()->assertSee('Linked private brief');
        $this->get($detail)->assertOk();
        $this->actingAs($admin)->put($link,['client_id'=>$two->id])->assertRedirect();
        $this->actingAs($owner)->get($detail)->assertNotFound();
        $this->get($list)->assertDontSee('Linked private brief');
        $this->actingAs($admin)->put($link,['client_id'=>null])->assertRedirect();
        $this->assertNull($brief->fresh()->client_id);
        $this->putJson($link,['client_id'=>999999])->assertUnprocessable();
    }
}
