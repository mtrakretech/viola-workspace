<?php
chdir(dirname(__DIR__, 2).'/clients__calendar/cc_mtr_1'); require 'vendor/autoload.php'; $app=require 'bootstrap/app.php'; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use App\Http\Controllers\{MetaAdsController,MetaAdsSettingsController};
use Illuminate\Support\Facades\{Http,DB};
$s=MetaAdsSettingsController::settings();
function check($name,$pass,$values) { if (!$pass) throw new RuntimeException($name.' failed'); echo json_encode(['test'=>$name,'result'=>$pass?'PASS':'FAIL','values'=>$values])."\n"; }
$h=MetaAdsController::fetch('/api/health'); check('T1',$h['ok']===true,$h);
$without=Http::timeout(20)->get($s['base_url'].'/api/accounts'); $a=MetaAdsController::fetch('/api/accounts'); check('T2',$without->status()===401&&$a['count']>=1,['without_key'=>$without->status(),'accounts'=>$a['count']]);
$p=MetaAdsController::fetch('/api/pages'); check('T3',collect($p['pages'])->every(fn($p)=>!empty($p['page'])||!empty($p['instagram'])),['pages'=>count($p['pages'])]);
$c=MetaAdsController::fetch('/api/campaigns',['entities'=>0,'limit'=>5]); check('T4',$c['count']>=0&&is_numeric($c['totals']['spend']),['count'=>$c['count'],'returned'=>count($c['campaigns']),'spend'=>$c['totals']['spend']]);
$r=MetaAdsController::fetch('/api/campaigns',['entities'=>0,'status'=>'running','limit'=>1000]); check('T5',collect($r['campaigns'])->every(fn($c)=>$c['status']==='running'),['count'=>count($r['campaigns']),'spend'=>$r['totals']['spend']]);
$id=$p['pages'][0]['page_id']; $c=MetaAdsController::fetch('/api/campaigns',['entities'=>0,'page_id'=>$id,'limit'=>1000]); check('T6',collect($c['campaigns'])->every(fn($c)=>$c['page_id']===$id),['page_id'=>$id,'count'=>count($c['campaigns']),'totals'=>$c['totals']]);
$q=['entities'=>0,'since'=>'2026-11-01','until'=>'2026-11-20','limit'=>1000]; $m=MetaAdsController::fetch('/api/campaigns',$q); check('T7',isset($m['campaigns']),['count'=>$m['count'],'spend'=>$m['totals']['spend']]);
DB::beginTransaction();
try {
$user=App\Models\User::forceCreate(['name'=>'Meta Ads isolation test','email'=>'meta-ads-test-'.bin2hex(random_bytes(6)).'@example.invalid','password'=>bcrypt(bin2hex(random_bytes(24))),'is_active'=>true]);
DB::table('meta_ads_user_pages')->insert(['user_id'=>$user->id,'page_id'=>$id]);
$request=Illuminate\Http\Request::create('/workspace/meta-ads/campaigns','GET',array_merge($q,['page_id'=>'unauthorized-page'])); $request->setUserResolver(fn()=>$user);
$d=(new MetaAdsController)->campaigns($request)->getData(true);
$expected=MetaAdsController::fetch('/api/campaigns',array_merge($q,['page_id'=>$id]));
check('T9 backend',collect($d['campaigns'])->every(fn($c)=>$c['page_id']===$id)&&$d['totals']===$expected['totals'],['page_id'=>$id,'count'=>$d['count'],'totals'=>$d['totals']]);
$query = array_merge($q, ['campaign_id' => $d['campaigns'][0]['id']]);
$reportRequest = Illuminate\Http\Request::create('/workspace/meta-ads/report', 'GET', $query);
$reportRequest->setUserResolver(fn() => $user);
$report = (new MetaAdsController)->report($reportRequest)->getData(true);
check('Report scope', $report['campaign']['page_id'] === $id, ['campaign_id' => $report['campaign']['id'], 'daily_rows' => count($report['daily'])]);
$admin = App\Models\User::whereHas('roles', fn($q) => $q->where('slug', 'super-admin'))->firstOrFail();
$reset = Illuminate\Http\Request::create('/users/'.$user->id, 'PUT', ['password' => 'Meta-reset-test-2026!']);
$reset->setUserResolver(fn() => $admin);
(new App\Http\Controllers\UserController)->update($reset, $user);
check('Password reset', Illuminate\Support\Facades\Hash::check('Meta-reset-test-2026!', $user->fresh()->password), ['hashed' => true]);
$reset->replace(['password' => '']);
(new App\Http\Controllers\UserController)->update($reset, $user);
check('Blank password preserved', Illuminate\Support\Facades\Hash::check('Meta-reset-test-2026!', $user->fresh()->password), []);
} finally {DB::rollBack();}
