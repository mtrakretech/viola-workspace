<?php
namespace App\Support;
use App\Models\Setting;
use App\Services\WorkspaceSectionNotification;
use Illuminate\Support\Facades\DB;
final class LogoBriefUpdates {
 public static function scan(): int {
  $path=config('services.workspace_support.logo_database');
  if (!$path || !is_file($path)) return 0;
  $pdo=new \PDO('sqlite:'.$path,null,null,[\PDO::ATTR_ERRMODE=>\PDO::ERRMODE_EXCEPTION]);
  $pdo->exec('PRAGMA query_only=ON');
  $key='logo_brief_updates_since';
  return DB::transaction(function()use($pdo,$key){
   DB::table('settings')->insertOrIgnore(['key'=>'logo_brief_scan_lock','value'=>'1','type'=>'text','created_at'=>now(),'updated_at'=>now()]);
   DB::table('settings')->where('key','logo_brief_scan_lock')->lockForUpdate()->first();
   $since=DB::table('settings')->where('key',$key)->value('value');
   if(!$since){Setting::set($key,now()->toIso8601String());return 0;}
   $query=$pdo->prepare('SELECT id,created_at,workspace_client_id FROM submissions WHERE deleted_at IS NULL AND created_at >= ? ORDER BY created_at,id');
   $query->execute([$since]); $count=0;
   foreach($query->fetchAll(\PDO::FETCH_ASSOC) as $row){
    $source='logo-brief:'.$row['id'];
    if(DB::table('workspace_section_updates')->where('source_key',$source)->exists())continue;
    WorkspaceSectionNotification::added(null,'بریفی لۆگۆ','','/?tool=logo-branding-brief',$row['workspace_client_id'] ? (int)$row['workspace_client_id'] : null,$source); ++$count;
   }
   $latest=$pdo->query('SELECT MAX(created_at) FROM submissions')->fetchColumn();
   if ($latest && $latest > $since) Setting::set($key,$latest);
   return $count;
  });
 }
}
