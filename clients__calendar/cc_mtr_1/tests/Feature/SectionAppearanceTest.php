<?php
namespace Tests\Feature;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class SectionAppearanceTest extends TestCase {
 use RefreshDatabase;
 public function test_section_save_is_isolated_resettable_and_validated(): void {
  $user=User::factory()->create(['is_active'=>true]);
  $role=Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']);
  $user->roles()->attach($role);
  $values=['background'=>'#123456','surface'=>'#234567','text'=>'#ffffff','muted'=>'#aaaaaa','border'=>'#333333','accent'=>'#abcdef','accent_text'=>'#000000','opacity'=>70,'title'=>'Example','description'=>'Test','use_palette'=>true,'tokens'=>['--color-amber-400'=>'#112233'],'copy'=>['copy-123456789abc'=>'New label']];
  $this->actingAs($user)->postJson('/workspace/appearance',['section'=>'profile','values'=>$values])->assertOk()->assertJsonPath('sections.profile.background','#123456');
  $this->postJson('/workspace/appearance',['section'=>'ai','values'=>$values])->assertOk()->assertJsonPath('sections.profile.title','Example')->assertJsonPath('sections.ai.title','Example');
  $this->postJson('/workspace/appearance',['section'=>'profile','reset'=>true])->assertOk()->assertJsonMissingPath('sections.profile')->assertJsonPath('sections.ai.title','Example');
  $values['tokens']=['--color-amber-400'=>'rgba(20, 30, 40, 0.5)'];
  $this->postJson('/workspace/appearance',['section'=>'ai','values'=>$values])->assertOk()->assertJsonPath('sections.ai.tokens.--color-amber-400','rgba(20, 30, 40, 0.5)');
  $values['tokens']=['--color-amber-400'=>'red; background: url(https://example.com)'];
  $this->postJson('/workspace/appearance',['section'=>'ai','values'=>$values])->assertStatus(422);
  $values['tokens']=['--color-zinc-50'=>'oklch(98.5% 0 none)'];
  $this->postJson('/workspace/appearance',['section'=>'ai','values'=>$values])->assertOk()->assertJsonPath('sections.ai.tokens.--color-zinc-50','oklch(98.5% 0 none)');
  $values['tokens']=['--color-zinc-50'=>'oklch(98.5% 0 none);color:red'];
  $this->postJson('/workspace/appearance',['section'=>'ai','values'=>$values])->assertStatus(422);
  $values['tokens']=['bad-token'=>'#123456'];
  $this->postJson('/workspace/appearance',['section'=>'ai','values'=>$values])->assertStatus(422);
 }
 public function test_every_section_persists_independently_and_reads_after_login_ends(): void {
  $user=User::factory()->create(['is_active'=>true]);
  $role=Role::firstOrCreate(['slug'=>'super-admin'],['name'=>'Super Admin']);$user->roles()->attach($role);
  $this->actingAs($user);
  $sections=\App\Http\Controllers\SectionAppearanceController::SECTIONS;
  foreach($sections as $index=>$section){
   $values=['background'=>'#123456','surface'=>'#234567','text'=>'#ffffff','muted'=>'#aaaaaa','border'=>'#333333','accent'=>'#abcdef','accent_text'=>'#000000','opacity'=>$index,'title'=>$section,'copy'=>['copy-123456789abc'=>$section.' label']];
   $this->postJson('/workspace/appearance',['section'=>$section,'values'=>$values])->assertOk()->assertJsonPath('sections.'.$section.'.title',$section);
  }
  $this->app['auth']->forgetGuards();
  $read=$this->getJson('/workspace/appearance')->assertOk();
  foreach($sections as $section)$read->assertJsonPath('sections.'.$section.'.copy.copy-123456789abc',$section.' label');
  $this->actingAs($user)->postJson('/workspace/appearance',['section'=>'profile','reset'=>true])->assertOk()->assertJsonMissingPath('sections.profile')->assertJsonPath('sections.ai.title','ai');
 }
 public function test_staff_cannot_change_shared_appearance(): void {
  $user=User::factory()->create(['is_active'=>true]);
  $this->actingAs($user)->postJson('/workspace/appearance',['section'=>'profile','reset'=>true])->assertForbidden();
 }
}
