<?php
namespace Tests\Feature;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB,Http,Cache};
use Tests\TestCase;
class MetaAdsCacheTest extends TestCase {
 use RefreshDatabase;
 public function test_cache_is_scoped_and_manual_refresh_replaces_it_for_ten_minutes(): void {
  Cache::flush();
  $user=User::factory()->create(['is_active'=>true]);
  $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(['*'=>Http::response(['campaigns'=>[['page_id'=>'123','budget'=>['type'=>'lifetime','amount'=>100,'planned_total'=>100]]], 'totals'=>['spend'=>12]],200)]);
  $url='/workspace/meta-ads/campaigns?since=2026-11-01&until=2026-11-21';
  $this->actingAs($user)->getJson($url)->assertOk();
  $this->getJson($url)->assertOk(); Http::assertSentCount(1);
  $this->getJson($url.'&fresh=1')->assertOk(); Http::assertSentCount(2);
  $this->getJson($url)->assertOk(); Http::assertSentCount(2);
  $this->travel(599)->seconds(); $this->getJson($url)->assertOk(); Http::assertSentCount(2);
  $this->travel(2)->seconds(); $this->getJson($url)->assertOk(); Http::assertSentCount(3);
  $other=User::factory()->create(['is_active'=>true]);
  $this->actingAs($other)->getJson($url)->assertForbidden();
 }
 public function test_report_refresh_replaces_daily_snapshot_cache(): void {
  Cache::flush();
  $user=User::factory()->create(['is_active'=>true]);
  $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(['*'=>Http::response(['campaigns'=>[['id'=>'456','page_id'=>'123','budget'=>['type'=>'lifetime','amount'=>100,'planned_total'=>100],'daily'=>[]]],'fetched_at'=>'now','stale'=>false,'since'=>'2026-11-01','until'=>'2026-11-21'],200)]);
  $url='/workspace/meta-ads/report?campaign_id=456&since=2026-11-01&until=2026-11-21';
  $this->actingAs($user)->getJson($url)->assertOk(); Http::assertSentCount(2);
  Http::assertSent(fn ($request) => str_contains($request->url(), '/api/snapshot') && $request['campaign_id'] === '456' && $request['limit'] === 1000);
  $this->getJson($url)->assertOk(); Http::assertSentCount(2);
  $this->getJson($url.'&fresh=1')->assertOk(); Http::assertSentCount(4);
  $this->getJson($url)->assertOk(); Http::assertSentCount(4);
 }
 public function test_cached_campaigns_cannot_survive_assignment_revocation_or_scope_mismatch(): void {
  Cache::flush();
  $user=User::factory()->create(['is_active'=>true]);
  $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(['*'=>Http::response(['campaigns'=>[['id'=>'456','page_id'=>'123','budget'=>['type'=>'lifetime','amount'=>100,'planned_total'=>100]]]],200)]);
  $url='/workspace/meta-ads/campaigns?since=2026-11-01&until=2026-11-21';
  $this->actingAs($user)->getJson($url)->assertOk();
  DB::table('meta_ads_user_pages')->where('user_id',$user->id)->delete();
  $this->getJson($url)->assertForbidden(); Http::assertSentCount(1);
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'789']);
  $this->getJson($url)->assertStatus(502); Http::assertSentCount(2);
  $user->update(['is_active'=>false]);
  $this->getJson($url)->assertUnauthorized(); Http::assertSentCount(2);
 }
 public function test_missing_live_budget_uses_labeled_cached_snapshot(): void {
  Cache::flush();
  $user=User::factory()->create(['is_active'=>true]);
  $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(fn ($request) => Http::response(str_contains($request->url(),'/api/snapshot')
   ? ['fetched_at'=>'2026-11-20T18:00:00Z','campaigns'=>[['id'=>'456','budget'=>['type'=>'lifetime','amount'=>50,'planned_total'=>50,'source'=>'live']]]]
   : ['campaigns'=>[['id'=>'456','page_id'=>'123','budget'=>null,'spend'=>20]]],200));
  $url='/workspace/meta-ads/campaigns?since=2026-11-01&until=2026-11-21';
  $this->actingAs($user)->getJson($url)->assertOk()->assertJsonPath('campaigns.0.budget.source','saved_snapshot')->assertJsonPath('campaigns.0.budget.planned_total',50)->assertJsonPath('campaigns.0.spend',20);
  $this->getJson($url)->assertOk(); Http::assertSentCount(2);
 }
 public function test_optional_budget_failure_does_not_hide_live_campaigns(): void {
  Cache::flush();
  $user=User::factory()->create(['is_active'=>true]);
  $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(fn ($request) => str_contains($request->url(),'/api/snapshot')
   ? Http::response(['error'=>'Snapshot unavailable'],424)
   : Http::response(['campaigns'=>[['id'=>'456','page_id'=>'123','budget'=>null,'spend'=>20]]],200));
  $this->actingAs($user)->getJson('/workspace/meta-ads/campaigns?since=2026-11-01&until=2026-11-21')->assertOk()->assertJsonPath('campaigns.0.budget',null)->assertJsonPath('campaigns.0.spend',20);
 }
 public function test_saved_budget_with_conflicting_page_is_not_merged(): void {
  Cache::flush();
  $user=User::factory()->create(['is_active'=>true]);
  $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(fn ($request) => Http::response(str_contains($request->url(),'/api/snapshot')
   ? ['campaigns'=>[['id'=>'456','page_id'=>'789','budget'=>['planned_total'=>999]]]]
   : ['campaigns'=>[['id'=>'456','page_id'=>'123','budget'=>null]]],200));
  $this->actingAs($user)->getJson('/workspace/meta-ads/campaigns?since=2026-11-01&until=2026-11-21')->assertOk()->assertJsonPath('campaigns.0.budget',null);
 }
 public function test_invalid_saved_budget_is_not_presented_as_money(): void {
  Cache::flush();
  $user=User::factory()->create(['is_active'=>true]);
  $user->roles()->attach(\App\Models\Role::firstOrCreate(['slug'=>'client'],['name'=>'Client']));
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(fn ($request) => Http::response(str_contains($request->url(),'/api/snapshot')
   ? ['campaigns'=>[['id'=>'456','budget'=>['type'=>'lifetime','amount'=>-10,'planned_total'=>'unknown']]]]
   : ['campaigns'=>[['id'=>'456','page_id'=>'123','budget'=>null]]],200));
  $this->actingAs($user)->getJson('/workspace/meta-ads/campaigns?since=2026-11-01&until=2026-11-21')->assertOk()->assertJsonPath('campaigns.0.budget',null);
 }
}
