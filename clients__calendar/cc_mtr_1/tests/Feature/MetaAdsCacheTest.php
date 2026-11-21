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
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(['*'=>Http::response(['campaigns'=>[['page_id'=>'123']], 'totals'=>['spend'=>12]],200)]);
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
  DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>'123']);
  Http::fake(['*'=>Http::response(['campaigns'=>[['id'=>'456','page_id'=>'123','daily'=>[]]],'fetched_at'=>'now','stale'=>false,'since'=>'2026-11-01','until'=>'2026-11-21'],200)]);
  $url='/workspace/meta-ads/report?campaign_id=456&since=2026-11-01&until=2026-11-21';
  $this->actingAs($user)->getJson($url)->assertOk(); Http::assertSentCount(2);
  $this->getJson($url)->assertOk(); Http::assertSentCount(2);
  $this->getJson($url.'&fresh=1')->assertOk(); Http::assertSentCount(4);
  $this->getJson($url)->assertOk(); Http::assertSentCount(4);
 }
}
