<?php
namespace App\Http\Controllers;
use App\Models\Client;
use App\Models\Task;
use Illuminate\Http\Request;
class WorkspaceSearchController extends Controller
{
    public function __invoke(Request $request) {
        abort_unless($request->user()?->is_active, 403);
        $data = $request->validate(['q' => 'required|string|min:2|max:100']);
        $user = $request->user();
        $prefix = addcslashes(trim($data['q']), '%_\\').'%';
        $items = collect();
        if ($user->isSuperAdmin() || in_array('view-clients', $user->getAllPermissions())) {
            $clients = Client::where('name', 'like', $prefix);
            if (!$user->isSuperAdmin()) $clients->whereHas('tasks', fn ($q) => $q->where('user_id', $user->id));
            $items = $clients->limit(10)->get()->map(fn ($c) => ['id' => 'client-'.$c->id, 'title' => $c->name, 'subtitle' => 'Client', 'url' => '/clients-calendar/clients/'.$c->id]);
        }
        if ($user->isSuperAdmin() || in_array('view-tasks', $user->getAllPermissions())) {
            $tasks = Task::with(['client:id,name', 'workType:id,name'])->whereHas('client', fn ($q) => $q->where('name', 'like', $prefix));
            if (!$user->isSuperAdmin()) $tasks->where('user_id', $user->id);
            $items = $items->concat($tasks->orderByDesc('scheduled_date')->limit(15)->get()->map(fn ($t) => ['id' => 'task-'.$t->id, 'title' => $t->client->name.' · '.($t->workType?->name ?? 'Task'), 'subtitle' => ($t->scheduled_date?->format('Y-m-d') ?? '').' · '.$t->status, 'url' => '/clients-calendar/tasks?client_id='.$t->client_id.'&date_filter=all']));
        }
        return response()->json(['items' => $items->values()]);
    }
}
