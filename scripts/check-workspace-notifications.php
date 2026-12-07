<?php
// Local-only, transaction-rolled-back regression check. Never sends a push request.
chdir(__DIR__.'/..');
require 'clients__calendar/cc_mtr_1/vendor/autoload.php';
$app=require 'clients__calendar/cc_mtr_1/bootstrap/app.php';
$app->make(implode(chr(92),['Illuminate','Contracts','Console','Kernel']))->bootstrap();
function cls(string $name): string {return str_replace('/',chr(92),$name);}
$DB=cls('Illuminate/Support/Facades/DB');$Carbon=cls('Carbon/Carbon');$Daily=cls('App/Support/DailyStaffNotifications');
$User=cls('App/Models/User');$Setting=cls('App/Models/Setting');$Crypt=cls('Illuminate/Support/Facades/Crypt');
$Job=cls('App/Jobs/DeliverWorkspaceWebPush');$WebPush=cls('App/Services/WorkspaceWebPush');
if(config('app.env')==='production' || !str_contains((string)config('database.connections.mysql.host'),'127.0.0.1'))throw new RuntimeException('Run against the isolated local database only.');
function check($condition,$message){if(!$condition)throw new RuntimeException($message);echo "PASS: $message".PHP_EOL;}
$DB::beginTransaction();
try {
 $Setting::set('daily_staff_notifications',json_encode($Daily::defaults()));
 $staff=$User::where('is_active',true)->whereHas('roles',fn($q)=>$q->where('slug','viola-staff'))->whereDoesntHave('roles',fn($q)=>$q->where('slug','client'))->get();
 check($staff->count()>=2,'staff role fixtures available');
 $a=$staff[0];$b=$staff[1];
 $User::whereKey($a->id)->update(['attendance_employee_id'=>'9001']);
 $User::whereKey($b->id)->update(['attendance_employee_id'=>'notify-test-absent']);
 $attendance=cls('App/Services/Attendance');
 $fake=new class {
  public function fetch():array{return ['employees'=>[['employee_id'=>'00000009001'],['employee_id'=>'9001'],['employee_id'=>'notify-test-absent']],'punches'=>[['employee_id'=>'00000009001','timestamp'=>'2035-01-02T09:00:00'],['employee_id'=>'9001','timestamp'=>'2035-01-02T09:00:00']],'records'=>[]];}
 };
 app()->instance($attendance,$fake);
 foreach(['09:00'=>0,'10:10'=>1,'18:00'=>3,'22:00'=>1,'23:00'=>1] as $time=>$expected){
  $Carbon::setTestNow($Carbon::parse('2035-01-02 '.$time,'Asia/Baghdad'));
  check($Daily::run()===$expected,"$time campaign count $expected");check($Daily::run()===0,"$time duplicate protection");
 }
 check(str_contains($Daily::messageTemplate($Daily::updateTemplate()),'@{name}'),'23:00 update mentions recipient');
 $disabled=$Daily::defaults();foreach($disabled as &$template){if($template['id']==='updates')$template['enabled']=false;}unset($template);$Setting::set('daily_staff_notifications',json_encode($disabled));
 $Carbon::setTestNow($Carbon::parse('2035-01-03 23:00','Asia/Baghdad'));check($Daily::run()===0,'23:00 update switch disables delivery');$Setting::set('daily_staff_notifications',json_encode($Daily::defaults()));
 $Carbon::setTestNow($Carbon::parse('2035-01-02 10:30','Asia/Baghdad'));
 check($Daily::run()===1,'10:30 attendance campaign created');
 $notice=$DB::table('workspace_announcements')->orderByDesc('id')->first();
 $ids=$DB::table('workspace_announcement_recipients')->where('announcement_id',$notice->id)->pluck('user_id')->all();
 check(in_array($b->id,$ids)&&!in_array($a->id,$ids),'absent staff included; punched staff excluded');
 $Carbon::setTestNow($Carbon::parse('2035-01-06 12:00','Asia/Baghdad'));
 check($Daily::run()===1,'Saturday noon weekly reminder');
 $notice=$DB::table('workspace_announcements')->orderByDesc('id')->first();
 $ids=$DB::table('workspace_announcement_recipients')->where('announcement_id',$notice->id)->pluck('user_id')->sort()->values()->all();
 check($ids===$staff->pluck('id')->sort()->values()->all(),'every active viola-staff recipient included exactly once');
 foreach(['10:10','10:30','12:00','18:00','22:00','23:00'] as $time){$Carbon::setTestNow($Carbon::parse('2035-01-05 '.$time,'Asia/Baghdad'));check($Daily::run()===0,"Friday $time blocked");}
 $Carbon::setTestNow($Carbon::parse('2035-01-02 10:30','Asia/Baghdad'));
 app()->instance($attendance,new class{public function fetch():array{throw new RuntimeException('Fixture unavailable');}});
 check($Daily::run()===0,'attendance outage sends no false absence alert');
 check(str_contains(preg_replace('/[\x{2066}-\x{2069}]/u', '', $Daily::personalized($Daily::messageTemplate($Daily::defaults()[0]),'Muhamed')),'بەیانی باش Muhamed'),'Sorani name mention');
 foreach(['apple'=>'https://web.push.apple.com/test-fixture','android'=>'https://fcm.googleapis.com/test-fixture'] as $platform=>$endpoint){
  $device=$DB::table('workspace_push_subscriptions')->insertGetId(['user_id'=>$a->id,'endpoint_hash'=>hash('sha256',$endpoint),'subscription'=>$Crypt::encryptString(json_encode(['endpoint'=>$endpoint,'keys'=>[]])),'created_at'=>now(),'updated_at'=>now()]);
  $job=new $Job($device,$a->id,$notice->id);check($job->queue==='workspace-push-'.$platform,"$platform uses independent queue");
 }
 $fakePush = new class extends \App\Services\WorkspaceWebPush {
  public array $payloads=[];
  public function send(object $device,array $payload): \Minishlink\WebPush\MessageSentReport {
   $this->payloads[]=$payload;
   return new \Minishlink\WebPush\MessageSentReport(new \GuzzleHttp\Psr7\Request('POST','https://fixture.invalid'),new \GuzzleHttp\Psr7\Response(201),true,'accepted fixture');
  }
 };
 $Carbon::setTestNow($Carbon::parse('2035-01-02 12:00','Asia/Baghdad'));
 foreach(['apple'=>'https://web.push.apple.com/test-fixture','android'=>'https://fcm.googleapis.com/test-fixture'] as $platform=>$endpoint){
  $device=$DB::table('workspace_push_subscriptions')->where('endpoint_hash',hash('sha256',$endpoint))->value('id');
  $job=new $Job($device,$a->id,$notice->id);$job->handle($fakePush);
  check($DB::table('workspace_push_deliveries')->where('device_id',$device)->where('status','accepted')->exists(),"$platform provider acceptance recorded");
 }
 check(count($fakePush->payloads)===2 && $fakePush->payloads[0]['body']===$fakePush->payloads[1]['body'] && str_contains($fakePush->payloads[0]['body'],\App\Support\DailyStaffNotifications::firstName($a->name)),'same personalized payload reaches both platform send paths');
 $service=cls('App/Services/WorkspaceSectionNotification');$Carbon::setTestNow($Carbon::parse('2035-01-05 13:00','Asia/Baghdad'));
 $before=$DB::table('workspace_announcements')->count();$service::added($a,'بۆچوونەکان','','/?tool=feedback');
 check($DB::table('workspace_announcements')->count()===$before,'Friday section update records no automatic campaign');
 check($DB::table('workspace_section_updates')->where('section','shortcut:feedback')->where('actor_id',$a->id)->exists(),'Friday update still tracks unread activity');
 $Carbon::setTestNow($Carbon::parse('2035-01-02 13:00','Asia/Baghdad'));
 $before=$DB::table('workspace_announcements')->count();
 $updatesBefore=$DB::table('workspace_section_updates')->count();
 $service::added($a,'فایلەکانی کڕیار','Fixture','/?tool=assets');
 check($DB::table('workspace_announcements')->count()===$before,'weekday section addition creates no inbox or device campaign');
 check($DB::table('workspace_section_updates')->count()===$updatesBefore+1,'weekday section addition preserves unread badge');
 $Request=cls('Illuminate/Http/Request');$Controller=cls('App/Http/Controllers/WorkspaceSectionUpdatesController');
 $controller=new $Controller();
 $query=$Request::create('/workspace/section-updates','GET');$query->setUserResolver(fn()=>$b);
 $beforeData=$controller($query)->getData(true);
 check(($beforeData['counts']['shortcut:feedback'] ?? 0)>=1,'other staff sees new feedback unread badge');
 $through=$beforeData['through']['shortcut:feedback'];
 $ack=$Request::create('/workspace/section-updates','POST',['section'=>'shortcut:feedback','through'=>$through]);$ack->setUserResolver(fn()=>$b);
 check($controller($ack)->getData(true)['counts']['shortcut:feedback']===0,'opening section clears only that user unread state');
 $DB::table('workspace_section_updates')->insert(['section'=>'shortcut:feedback','actor_id'=>$a->id,'created_at'=>now()]);
 check($controller($ack)->getData(true)['counts']['shortcut:feedback']===1,'concurrent arrival remains unread after stale acknowledgement');
 $DB::table('workspace_section_updates')->insert(['section'=>'production','actor_id'=>$a->id,'created_at'=>now()]);
 $production=$controller($query)->getData(true);
 check(($production['counts']['production'] ?? 0)>=1,'new XAM counted for another production viewer');
 $productionAck=$Request::create('/workspace/section-updates','POST',['section'=>'production','through'=>$production['through']['production']]);$productionAck->setUserResolver(fn()=>$b);
 check($controller($productionAck)->getData(true)['counts']['production']===0,'opening production clears XAM badge');
 $admin=$User::where('is_active',true)->whereHas('roles',fn($q)=>$q->where('slug','super-admin'))->firstOrFail();
 $activityQuery=$Request::create('/workspace/section-updates','GET');$activityQuery->setUserResolver(fn()=>$admin);
 $DB::table('workspace_section_reads')->where('user_id',$admin->id)->where('section','activity-log')->delete();
 check($controller($activityQuery)->getData(true)['counts']['activity-log']===0,'activity baseline avoids historical flood');
 $DB::table('activity_logs')->insert(['user_id'=>$b->id,'user_name'=>$b->name,'action'=>'created','category'=>'clients','description'=>'Unread fixture','created_at'=>now()]);
 $activity=$controller($activityQuery)->getData(true);
 check($activity['counts']['activity-log']===1,'activity badge includes another user update');
 $activityAck=$Request::create('/workspace/section-updates','POST',['section'=>'activity-log','through'=>$activity['through']['activity-log']]);$activityAck->setUserResolver(fn()=>$admin);
 check($controller($activityAck)->getData(true)['counts']['activity-log']===0,'activity review clears badge');
} finally {$DB::rollBack();$Carbon::setTestNow();$Setting::clearCache();}
echo "All fixtures rolled back; no push jobs were released.".PHP_EOL;
