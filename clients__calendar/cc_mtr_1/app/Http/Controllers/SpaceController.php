<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\SpaceNode;
use App\Models\Space;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkType;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class SpaceController extends Controller
{
    private function canEdit(Request $request): bool
    {
        return $request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-spaces');
    }

    private function taskAccessRule(Request $request): \Closure
    {
        return function ($attribute, $value, $fail) use ($request) {
            if ($value !== null && !$request->user()->scopeWorkspaceTasks(Task::query())->whereKey($value)->exists()) {
                $fail('This Calendar task is unavailable.');
            }
        };
    }

    public function index(Request $request)
    {
        return Inertia::render('Spaces/Index', [
            'spaces' => Space::orderByDesc('updated_at')->get(),
            'canEdit' => $this->canEdit($request),
        ]);
    }

    public function create(Request $request)
    {
        abort_unless($this->canEdit($request), 403);
        $data = $request->validate(['name' => ['required', 'string', 'max:255']]);
        $space = Space::create($data);
        return redirect('/clients-calendar/spaces/'.$space->id);
    }

    public function rename(Request $request, Space $space)
    {
        abort_unless($this->canEdit($request), 403);
        $space->update($request->validate(['name' => ['required', 'string', 'max:255']]));
        return back();
    }

    public function deleteSpace(Request $request, Space $space)
    {
        abort_unless($this->canEdit($request), 403);
        $space->delete();
        return back();
    }

    public function show(Request $request, Space $space)
    {
        $nodes = SpaceNode::where('space_id', $space->id)->get();
        $assets = DB::table('space_assets')->whereIn('space_node_id', $nodes->modelKeys())
            ->select('id', 'space_node_id', 'kind', 'name', 'value')->get()->groupBy('space_node_id');

        return Inertia::render('Spaces/Show', [
            'client' => $space->only('id', 'name'),
            'clients' => $request->user()->workspaceClients()->select('id', 'name', 'main_logo_path')->orderBy('name')->get(),
            'nodes' => $nodes->map(function ($node) use ($assets) {
                $data = $node->only('id', 'task_id', 'kind', 'content', 'file_name', 'x', 'y', 'wire_color', 'title');
                $data['assets'] = $assets->get($node->id, collect())->map(fn ($asset) => ['id' => $asset->id, 'kind' => $asset->kind, 'name' => $asset->name, 'url' => $asset->kind === 'file' ? '/clients-calendar/spaces/assets/'.$asset->id : $asset->value]);
                return $data;
            }),
            'connections' => DB::table('space_connections')->join('space_nodes', 'space_nodes.id', '=', 'space_connections.source_id')->where('space_nodes.space_id', $space->id)->whereIn('source_id', $nodes->modelKeys())->whereIn('target_id', $nodes->modelKeys())->select('space_connections.id', 'source_id', 'target_id')->get(),
            'library' => DB::table('space_library')->select('id', 'title', 'kind')->orderByDesc('id')->get(),
            'tasks' => $request->user()->scopeWorkspaceTasks(Task::with(['user:id,name,avatar', 'workType:id,name', 'client:id,name,main_logo_path']))->orderByDesc('id')->get()->map(function ($task) {
                $data = $task->toArray();
                foreach (['scheduled_date', 'prepare_date', 'production_date', 'cgi_date'] as $field) {
                    $data[$field] = $task->$field?->format('Y-m-d');
                }
                return $data;
            }),
            'employees' => User::where('is_active', true)->whereDoesntHave('roles', fn ($q) => $q->where('slug', 'client'))->select('id', 'name', 'avatar')->orderBy('name')->get(),
            'workTypes' => WorkType::where('is_active', true)->select('id', 'name')->orderBy('name')->get(),
            'canEdit' => $this->canEdit($request),
            'canCreateTask' => !$request->user()->hasPostOnlyAccess() && ($request->user()->isSuperAdmin() || $request->user()->hasPermission('create-tasks')),
        ]);
    }

    public function connect(Request $request, Space $space)
    {
        abort_unless($this->canEdit($request), 403);
        $data = $request->validate([
            'source_id' => ['required', Rule::exists('space_nodes', 'id')->where('space_id', $space->id)],
            'target_id' => ['required', 'different:source_id', Rule::exists('space_nodes', 'id')->where('space_id', $space->id)],
        ]);
        DB::table('space_connections')->insertOrIgnore($data);
        if ($request->wantsJson()) return response()->json(DB::table('space_connections')->where($data)->first());
        return back();
    }

    public function disconnect(Request $request, Space $space, int $connection)
    {
        abort_unless($this->canEdit($request), 403);
        DB::table('space_connections')->where('id', $connection)->whereIn('source_id', SpaceNode::where('space_id', $space->id)->select('id'))->delete();
        return back();
    }

    public function historyConnection(Request $request, Space $space)
    {
        abort_unless($this->canEdit($request), 403);
        $data = $request->validate([
            'source_id' => ['required', Rule::exists('space_nodes', 'id')->where('space_id', $space->id)],
            'target_id' => ['required', 'different:source_id', Rule::exists('space_nodes', 'id')->where('space_id', $space->id)],
            'present' => ['required', 'boolean'],
        ]);
        $pair = ['source_id' => $data['source_id'], 'target_id' => $data['target_id']];
        $changed = $data['present'] ? DB::table('space_connections')->insertOrIgnore($pair) : DB::table('space_connections')->where($pair)->delete();
        if (!$changed) return back()->withErrors(['history' => 'Undo cancelled: this connection changed.']);
        return back();
    }

    public function store(Request $request, Space $space)
    {
        abort_unless($this->canEdit($request), 403);
        $data = $request->validate([
            'kind' => ['required', Rule::in(['text', 'link', 'file', 'reference', 'note', 'comment', 'list'])],
            'content' => ['nullable', 'string', 'max:10000', Rule::requiredIf($request->input('kind') === 'link'), ...($request->input('kind') === 'link' ? ['url:http,https', 'max:2048'] : [])],
            'file' => [Rule::requiredIf($request->input('kind') === 'file'), 'nullable', 'file', 'max:51200'],
            'task_id' => ['nullable', Rule::exists('tasks', 'id'), $this->taskAccessRule($request)],
            'x' => ['required', 'integer', 'between:-2147483000,2147483000'], 'y' => ['required', 'integer', 'between:-2147483000,2147483000'],
        ]);
        $path = null;
        try {
            if ($request->hasFile('file')) {
                $path = $request->file('file')->store('space-references', 'local');
                if (! $path) throw new \RuntimeException('Unable to store reference.');
                $data['file_name'] = mb_substr($request->file('file')->getClientOriginalName(), 0, 255);
                $data['file_path'] = $path;
            }
            SpaceNode::create($data + ['space_id' => $space->id]);
        } catch (\Throwable $e) {
            if ($path) Storage::disk('local')->delete($path);
            throw $e;
        }
        return back();
    }

    public function update(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id, 403);
        $node->update($request->validate([
            'content' => ['nullable', 'string', 'max:10000', ...($node->kind === 'link' ? ['required', 'url:http,https', 'max:2048'] : ($node->kind === 'reference' ? ['url:http,https', 'max:2048'] : []))],
            'task_id' => ['nullable', Rule::exists('tasks', 'id'), $this->taskAccessRule($request)],
            'x' => ['sometimes', 'integer', 'between:-2147483000,2147483000'], 'y' => ['sometimes', 'integer', 'between:-2147483000,2147483000'],
            'wire_color' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'title' => ['nullable', 'string', 'max:255'],
        ]));
        return $request->wantsJson() ? response()->json(['ok' => true]) : back();
    }

    public function historyContent(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id && in_array($node->kind, ['text', 'note', 'comment', 'list'], true), 403);
        $data = $request->validate(['expected' => ['nullable', 'string', 'max:10000'], 'content' => ['nullable', 'string', 'max:10000']]);
        $expected = $data['expected'] ?? '';
        $updated = SpaceNode::whereKey($node->id)->where('space_id', $space->id)
            ->where(function ($query) use ($expected) { $query->where('content', $expected); if ($expected === '') $query->orWhereNull('content'); })
            ->update(['content' => $data['content'] ?? null]);
        if (!$updated) return back()->withErrors(['history' => 'Undo cancelled: this node changed since your edit.']);
        return back();
    }

    public function historyPosition(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id, 403);
        $data = $request->validate([
            'expected_x' => ['required', 'integer', 'between:-2147483000,2147483000'],
            'expected_y' => ['required', 'integer', 'between:-2147483000,2147483000'],
            'x' => ['required', 'integer', 'between:-2147483000,2147483000'],
            'y' => ['required', 'integer', 'between:-2147483000,2147483000'],
        ]);
        $updated = SpaceNode::whereKey($node->id)->where('space_id', $space->id)
            ->where('x', $data['expected_x'])->where('y', $data['expected_y'])
            ->update(['x' => $data['x'], 'y' => $data['y']]);
        if (!$updated) return back()->withErrors(['history' => 'Undo cancelled: this node moved since your edit.']);
        return back();
    }

    public function historyTask(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id && $node->kind !== 'task', 403);
        $data = $request->validate([
            'expected' => ['present', 'nullable', 'integer'],
            'task_id' => ['present', 'nullable', 'integer', Rule::exists('tasks', 'id'), $this->taskAccessRule($request)],
        ]);
        $query = SpaceNode::whereKey($node->id)->where('space_id', $space->id);
        $data['expected'] === null ? $query->whereNull('task_id') : $query->where('task_id', $data['expected']);
        if (!$query->update(['task_id' => $data['task_id']])) return $request->wantsJson() ? response()->json(['message' => 'Connection changed. Refresh and retry.'], 409) : back()->withErrors(['history' => 'Undo cancelled: this task connection changed.']);
        return $request->wantsJson() ? response()->json(['ok' => true]) : back();
    }

    public function duplicate(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id && in_array($node->kind, ['text', 'note', 'comment', 'list'], true), 403);
        $copy = $node->replicate(['task_id', 'file_name', 'file_path']);
        $copy->x = min(2147483000, $node->x + 40);
        $copy->y = min(2147483000, $node->y + 40);
        $copy->save();
        return back();
    }

    public function saveLibrary(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id && in_array($node->kind, ['text', 'note', 'comment', 'list'], true), 403);
        $data = $request->validate(['title' => ['required', 'string', 'max:255']]);
        DB::table('space_library')->insert(['title' => $data['title'], 'kind' => $node->kind, 'content' => $node->content, 'wire_color' => $node->wire_color, 'created_at' => now(), 'updated_at' => now()]);
        return back()->with('success', 'Saved to library.');
    }

    public function insertLibrary(Request $request, Space $space, int $item)
    {
        abort_unless($this->canEdit($request), 403);
        $data = $request->validate(['x' => ['required', 'integer', 'between:-2147483000,2147483000'], 'y' => ['required', 'integer', 'between:-2147483000,2147483000']]);
        $entry = DB::table('space_library')->where('id', $item)->first();
        abort_unless($entry, 404);
        SpaceNode::create(['space_id' => $space->id, 'kind' => $entry->kind, 'title' => $entry->title, 'content' => $entry->content, 'wire_color' => $entry->wire_color] + $data);
        return back();
    }

    public function upload(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id && $node->kind === 'reference', 403);
        $request->validate(['file' => ['required', 'file', 'max:51200']]);
        $file = $request->file('file');
        $path = $file->store('space-references', 'local');
        if (! $path) throw new \RuntimeException('Unable to store reference.');
        $old = $node->file_path;
        try { $node->update(['file_name' => mb_substr($file->getClientOriginalName(), 0, 255), 'file_path' => $path]); }
        catch (\Throwable $e) { Storage::disk('local')->delete($path); throw $e; }
        if ($old) Storage::disk('local')->delete($old);
        return back();
    }

    public function asset(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id && $node->kind === 'reference', 403);
        $data = $request->validate(['files' => ['nullable', 'array', 'max:20'], 'files.*' => ['file', 'max:51200'], 'link' => ['nullable', 'url:http,https', 'max:2048']]);
        $paths = [];
        try {
            DB::transaction(function () use ($data, $node, &$paths) {
                foreach ($data['files'] ?? [] as $file) {
                    $path = $file->store('space-references', 'local');
                    if (! $path) throw new \RuntimeException('Unable to store reference.');
                    $paths[] = $path;
                    DB::table('space_assets')->insert(['space_node_id' => $node->id, 'kind' => 'file', 'name' => mb_substr($file->getClientOriginalName(), 0, 255), 'value' => $path, 'created_at' => now(), 'updated_at' => now()]);
                }
                if (! empty($data['link'])) DB::table('space_assets')->insert(['space_node_id' => $node->id, 'kind' => 'link', 'name' => mb_substr($data['link'], 0, 255), 'value' => $data['link'], 'created_at' => now(), 'updated_at' => now()]);
            });
        } catch (\Throwable $e) { Storage::disk('local')->delete($paths); throw $e; }
        return back();
    }

    public function assetFile(Request $request, int $asset)
    {
        $item = DB::table('space_assets')->where('id', $asset)->where('kind', 'file')->first();
        abort_unless($item && SpaceNode::whereKey($item->space_node_id)->exists() && Storage::disk('local')->exists($item->value), 404);
        $mime = Storage::disk('local')->mimeType($item->value);
        if (in_array($mime, ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm'], true)) {
            return Storage::disk('local')->response($item->value, null, ['Content-Type' => $mime, 'X-Content-Type-Options' => 'nosniff', 'Content-Security-Policy' => "default-src 'none'; sandbox"]);
        }
        return Storage::disk('local')->download($item->value, $item->name, ['X-Content-Type-Options' => 'nosniff']);
    }

    public function destroy(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && $node->space_id === $space->id, 403);
        $path = $node->file_path;
        $paths = DB::table('space_assets')->where('space_node_id', $node->id)->where('kind', 'file')->pluck('value')->all();
        $node->delete();
        if ($path) Storage::disk('local')->delete($path);
        Storage::disk('local')->delete($paths);
        return back();
    }

    public function file(Request $request, SpaceNode $node)
    {
        abort_unless(in_array($node->kind, ['file', 'reference'], true) && $node->file_path && Storage::disk('local')->exists($node->file_path), 404);
        return Storage::disk('local')->download($node->file_path, $node->file_name, ['X-Content-Type-Options' => 'nosniff']);
    }

    public function task(Request $request, Space $space)
    {
        abort_unless($this->canEdit($request) && !$request->user()->hasPostOnlyAccess() && ($request->user()->isSuperAdmin() || $request->user()->hasPermission('create-tasks')), 403);
        $data = $request->validate([
            'client_id' => ['required', Rule::exists('clients', 'id')->where('is_active', true)],
            'user_id' => ['required', Rule::exists('users', 'id')->where('is_active', true)],
            'work_type_id' => ['required', Rule::exists('work_types', 'id')->where('is_active', true)],
            'date' => ['required', 'date'], 'phase' => ['required', Rule::in(['post', 'prepare', 'production'])],
        ]);
        $dateField = ['post' => 'scheduled_date', 'prepare' => 'prepare_date', 'production' => 'production_date'][$data['phase']];
        DB::transaction(function () use ($data, $dateField, $request, $space) {
            $task = Task::create(['client_id' => $data['client_id'], 'user_id' => $data['user_id'], 'work_type_id' => $data['work_type_id'], $dateField => $data['date'], 'created_by' => $request->user()->id, 'status' => 'pending', 'prepare_status' => 'pending', 'production_status' => 'pending', 'cgi_status' => 'pending']);
            SpaceNode::create(['space_id' => $space->id, 'task_id' => $task->id, 'kind' => 'task', 'x' => 740, 'y' => 100]);
        });
        return back()->with('success', 'Task created. Connect nodes to it on the canvas.');
    }

    public function updateTask(Request $request, Space $space, SpaceNode $node)
    {
        abort_unless($this->canEdit($request) && !$request->user()->hasPostOnlyAccess() && ($request->user()->isSuperAdmin() || $request->user()->hasPermission('edit-tasks')) && $node->space_id === $space->id && $node->kind === 'task' && $node->task_id, 403);
        $data = $request->validate([
            'client_id' => ['required', Rule::exists('clients', 'id')->where('is_active', true)],
            'user_id' => ['required', Rule::exists('users', 'id')->where('is_active', true)],
            'work_type_id' => ['required', Rule::exists('work_types', 'id')->where('is_active', true)],
            'date' => ['required', 'date_format:Y-m-d'],
        ]);
        $task = Task::findOrFail($node->task_id);
        $dateField = $task->production_date ? 'production_date' : ($task->prepare_date && !$task->scheduled_date ? 'prepare_date' : 'scheduled_date');
        $task->update(['client_id' => $data['client_id'], 'user_id' => $data['user_id'], 'work_type_id' => $data['work_type_id'], $dateField => $data['date']]);
        return back();
    }
}
