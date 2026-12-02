<?php
namespace App\Http\Controllers;
use App\Models\Task;
use App\Support\WorkspacePageLink;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
class WorkspaceSearchController extends Controller
{
    public function __invoke(Request $request)
    {
        $user=$request->user();
        abort_unless($user?->is_active,403);
        abort_unless($user->isSuperAdmin() || $user->hasPermission('workspace-search'),403);
        $data=$request->validate(['q'=>'required|string|min:2|max:100']);
        $term=trim($data['q']); $like='%'.addcslashes($term,'%_\\').'%'; $items=collect();
        $user->workspaceClients()->where('name','like',$like)->limit(12)->get()->each(fn($c)=>$items->push(['id'=>'client-'.$c->id,'title'=>$c->name,'subtitle'=>'Client','category'=>'Client Assets','url'=>WorkspacePageLink::to('assets', '/clients-calendar/clients/'.$c->id)]));
        $tasks=$user->scopeWorkspaceTasks(Task::with(['client:id,name','workType:id,name']))->where(fn($q)=>$q->where('notes','like',$like)->orWhere('external_name','like',$like)->orWhereHas('client',fn($c)=>$c->where('name','like',$like))->orWhereHas('workType',fn($w)=>$w->where('name','like',$like)))->orderByDesc('scheduled_date')->limit(20)->get();
        $tasks->each(fn($t)=>$items->push(['id'=>'task-'.$t->id,'title'=>($t->client?->name??$t->external_name??'Task').' · '.($t->workType?->name??'Task'),'subtitle'=>($t->scheduled_date?->format('Y-m-d')??'').' · '.$t->status,'category'=>$t->production_date?'Production':'Calendar','url'=>'/clients-calendar/calendar?task='.$t->id]));
        if($user->isSuperAdmin()||(!$user->isClient() && $user->hasRole('viola-staff'))) { $path='workspace-inspiration/viola-staff-team.json'; if(Storage::disk('local')->exists($path)) foreach((json_decode(Storage::disk('local')->get($path),true)['items']??[]) as $e) if(str_contains(mb_strtolower(implode(' ',array_intersect_key($e,array_flip(['title','category','note','industryType'])))),mb_strtolower($term))) $items->push(['id'=>'inspiration-'.$e['id'],'title'=>$e['title'],'subtitle'=>$e['category'].' · '.($e['note']??''),'category'=>'Inspiration','url'=>'/']); }
        if($user->isSuperAdmin()||$user->hasPermission('workspace-assets-download')) { $assets=DB::table('workspace_client_assets')->join('clients','clients.id','=','workspace_client_assets.client_id')->whereIn('workspace_client_assets.client_id',$user->workspaceClients()->select('id'))->where('workspace_client_assets.name','like',$like)->limit(15)->get(['workspace_client_assets.id','workspace_client_assets.name','workspace_client_assets.category','clients.id as client_id','clients.name as client_name']); foreach($assets as $a)$items->push(['id'=>'asset-'.$a->id,'title'=>$a->name,'subtitle'=>$a->client_name.' · '.$a->category,'category'=>'Client Assets','url'=>WorkspacePageLink::to('assets', '/clients-calendar/clients/'.$a->client_id, ['section'=>$a->category])]); }
        return response()->json(['items'=>$items->unique('id')->take(40)->values()])->header('Cache-Control','private, no-store');
    }
}
