<?php
namespace App\Http\Controllers;
use App\Support\ClientAssetAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class WorkspaceSectionUpdatesController extends Controller {
 public function __invoke(Request $request) {
  $user=$request->user(); abort_unless($user->is_active,403);
  $staff=!$user->isClient() && ($user->isSuperAdmin() || $user->hasRole('viola-staff'));
  $sections=[];
  if (!$user->isClient() && $user->hasPermission('view-production-team')) $sections[]='production';
  if ($staff && $user->canUsePasswordManager()) $sections[]='tool:password-manager';
  if (ClientAssetAccess::canBrowse($user)) $sections[]='Client Assets';
  if ($user->isClient()) array_push($sections,'tool:social-media-brief','tool:logo-branding-brief','shortcut:feedback');
  if ($staff) array_push($sections,'Inspiration','tool:social-media-brief','tool:logo-branding-brief','shortcut:feedback');
  $data=$request->validate(['section'=>['sometimes','string','max:80'],'through'=>['sometimes','integer','min:0'],'clientId'=>['sometimes','integer','min:1']]);
  // Activity has its own existing audit stream; establish a baseline without a historical flood.
  $activity=$user->isSuperAdmin() ? DB::table('activity_logs')->where('created_at','>=',now()->subMonthsNoOverflow(2))->where('description','not like','%activity/heartbeat%')->where('description','not like','%notifications/push/status%')->where(fn($q)=>$q->whereNull('user_id')->orWhere('user_id','!=',$user->id)) : null;
  if ($activity) {
   $latest=(int)(clone $activity)->max('id');
   DB::table('workspace_section_reads')->insertOrIgnore(['user_id'=>$user->id,'section'=>'activity-log','last_id'=>$latest]);
   if ($request->isMethod('post') && ($data['section'] ?? '')==='activity-log') {
    DB::table('workspace_section_reads')->where('user_id',$user->id)->where('section','activity-log')->where('last_id','<',min($latest,(int)($data['through'] ?? 0)))->update(['last_id'=>min($latest,(int)($data['through'] ?? 0))]);
   }
  }
  if ($request->isMethod('post') && !(($data['section'] ?? '')==='activity-log' && $activity)) {
   abort_unless(in_array($data['section'] ?? '',$sections,true),403);
   $section=$data['section'];
   $query=DB::table('workspace_section_updates')->where('section',$section);
   if($section==='Client Assets') {
    $client=\App\Models\Client::findOrFail($data['clientId'] ?? 0);
    abort_unless(ClientAssetAccess::canRead($user,$client),403);
    $query->where('client_id',$client->id); $section.=':'.$client->id;
   }
   if ($user->isClient() && in_array($section,['tool:social-media-brief','tool:logo-branding-brief'],true)) $query->whereIn('client_id',$user->workspaceClients()->where('is_active',true)->pluck('id'));
   $through=min((int)($data['through'] ?? 0),(int)$query->max('id'));
   $old=(int)DB::table('workspace_section_reads')->where('user_id',$user->id)->where('section',$section)->value('last_id');
   DB::table('workspace_section_reads')->upsert([['user_id'=>$user->id,'section'=>$section,'last_id'=>max($old,$through)]],['user_id','section'],['last_id']);
  }
  $reads=DB::table('workspace_section_reads')->where('user_id',$user->id)->pluck('last_id','section');
  $counts=[]; $through=[]; $clients=[];
  if ($activity) {
   $through['activity-log']=$latest;
   $counts['activity-log']=$activity->where('id','>',(int)($reads['activity-log'] ?? $latest))->count();
  }
  // One grouped query covers every section without per-client rules.
  $perClient=$user->isClient() ? ['Client Assets','tool:social-media-brief','tool:logo-branding-brief'] : ['Client Assets'];
  $simple=array_values(array_diff($sections,$perClient));
  foreach($simple as $section) { $through[$section]=0; $counts[$section]=0; }
  if ($simple) {
   $unread='SUM(CASE '.str_repeat('WHEN section = ? AND id > ? THEN 1 ',count($simple)).'ELSE 0 END)';
   $bindings=array_merge(...array_map(fn($section)=>[$section,(int)($reads[$section] ?? 0)],$simple));
   $rows=DB::table('workspace_section_updates')->whereIn('section',$simple)->where(fn($q)=>$q->whereNull('actor_id')->orWhere('actor_id','!=',$user->id))
    ->groupBy('section')->selectRaw('section, MAX(id) AS latest, '.$unread.' AS unread',$bindings)->get();
   foreach($rows as $row) { $through[$row->section]=(int)$row->latest; $counts[$row->section]=(int)$row->unread; }
  }
  foreach(array_diff($sections,$simple) as $section) {
   $q=DB::table('workspace_section_updates')->where('section',$section)->where(fn($q)=>$q->whereNull('actor_id')->orWhere('actor_id','!=',$user->id));
   if ($section==='Client Assets') {
    $ids=($staff ? \App\Models\Client::query() : $user->workspaceClients())->where('is_active',true)->pluck('id');
    $q->whereIn('client_id',$ids);
   }
   if ($user->isClient() && in_array($section,['tool:social-media-brief','tool:logo-branding-brief'],true)) $q->whereIn('client_id',$user->workspaceClients()->where('is_active',true)->pluck('id'));
   $through[$section]=(int)(clone $q)->max('id');
   if($section==='Client Assets') {
    $rows=$q->get(['id','client_id']);
    $unread=$rows->filter(fn($row)=>$row->id>(int)($reads['Client Assets:'.$row->client_id] ?? 0));
    $counts[$section]=$unread->count();
    $clients=$unread->groupBy('client_id')->map->count();
   } else $counts[$section]=$q->where('id','>',(int)($reads[$section] ?? 0))->count();
  }
  return response()->json(compact('counts','through','clients'))->header('Cache-Control','no-store');
 }
}
