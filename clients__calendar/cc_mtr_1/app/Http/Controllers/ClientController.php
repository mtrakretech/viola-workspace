<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\Task;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use App\Models\ClientMonthlyTarget;

class ClientController extends Controller
{
    private const PRINT_COLOR_DEFAULTS = [
        'print_primary_color' => '#0F3F35',
        'print_accent_color' => '#FFD22E',
        'print_reel_color' => '#FF3366',
        'print_text_color' => '#FFFFFF',
    ];

    private const LOGO_FIELDS = [
        'main_logo' => 'main_logo_path',
        'prepare_logo' => 'prepare_logo_path',
        'post_logo' => 'post_logo_path',
        'production_logo' => 'production_logo_path',
    ];

    public function index(Request $request)
    {
        $user = $request->user();
        abort_unless($user->isSuperAdmin() || $user->isClient() || $user->hasPostOnlyAccess() || $user->hasPermission('view-clients'), 403);
        $clientQuery = $user->isSuperAdmin() ? Client::query() : $user->workspaceClients();
        $clients = $clientQuery->orderBy('name')->get();

        return Inertia::render('Clients/Index', [
            'clients' => $clients,
            'folderAssets' => ($user->isSuperAdmin() || $user->hasPermission('workspace-assets-download'))
                ? DB::table('workspace_client_assets')->whereIn('client_id', $clients->modelKeys())->orderByDesc('id')->get(['id', 'client_id', 'category', 'name'])->groupBy('client_id')
                : (object) [],
            'canDownloadFolderAssets' => $user->isSuperAdmin() || $user->hasPermission('workspace-assets-download'),
        ]);
    }

    public function updateMonthlyTarget(Request $request, Client $client)
    {
        abort_if(!$request->user()->isSuperAdmin() && ($request->user()->isClient() || $request->user()->hasPostOnlyAccess()), 403);
        $validated = $request->validate([
            'month' => 'required|date_format:Y-m',
            'reels' => 'required|integer|min:0|max:10000',
            'posts' => 'required|integer|min:0|max:10000',
            'stories' => 'required|integer|min:0|max:10000',
        ]);
        ClientMonthlyTarget::updateOrCreate(
            ['client_id' => $client->id, 'month' => $validated['month']],
            ['reels' => $validated['reels'], 'posts' => $validated['posts'], 'stories' => $validated['stories']],
        );
        return back()->with('success', 'Monthly client targets saved.');
    }

    public function show(Request $request, Client $client)
    {
        $user = $request->user();
        abort_unless($user->isSuperAdmin() || (($user->isClient() || $user->hasPostOnlyAccess() || $user->hasPermission('view-clients')) && $user->workspaceClients()->whereKey($client->id)->exists()), 403);
        $tasks = Task::query()->where('client_id', $client->id)
            ->where(fn ($dates) => $dates->whereNotNull('scheduled_date')->orWhereNotNull('prepare_date')->orWhereNotNull('production_date'))
            ->with($user->isClient() ? ['workType'] : ['user:id,name,avatar', 'workType', 'creator:id,name'])
            ->orderByRaw('COALESCE(production_date, scheduled_date, prepare_date) DESC')
            ->get();
        
        $stats = [
            'total_tasks' => $tasks->count(),
            'pending_prepare' => $tasks->where('prepare_date', '!=', null)->where('prepare_status', 'pending')->count(),
            'pending_production' => $tasks->where('production_date', '!=', null)->where('production_status', 'pending')->count(),
            'pending_post' => $tasks->where('scheduled_date', '!=', null)->where('status', 'pending')->count(),
            'completed' => $tasks->filter->isEffectivelyCompleted()->count(),
        ];

        return Inertia::render('Clients/Show', [
            'client' => $client,
            'assets' => DB::table('workspace_client_assets')->where('client_id', $client->id)->orderByDesc('id')->get(['id', 'category', 'name']),
            'tasks' => $user->isClient() ? $tasks->map(fn (Task $task) => collect($task->toArray())->except(['notes', 'user_id', 'created_by'])) : $tasks,
            'stats' => $stats,
        ]);
    }

    public function store(Request $request)
    {
        abort_if(!$request->user()->isSuperAdmin() && ($request->user()->isClient() || $request->user()->hasPostOnlyAccess()), 403);
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'monthly_reels' => 'sometimes|required|integer|min:0|max:10000',
            'monthly_posts' => 'sometimes|required|integer|min:0|max:10000',
            'monthly_stories' => 'sometimes|required|integer|min:0|max:10000',
            'description' => 'nullable|string|max:1000',
            'main_logo' => 'nullable|image|mimes:jpeg,png,jpg,gif,svg,webp|max:2048',
            'prepare_logo' => 'nullable|image|mimes:png|max:2048',
            'post_logo' => 'nullable|image|mimes:png|max:2048',
            'production_logo' => 'nullable|image|mimes:png|max:2048',
            'print_primary_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'print_accent_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'print_reel_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'print_text_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'is_active' => 'boolean',
        ]);

        $validated = array_merge($this->withDefaultPrintColors($validated, true), $this->storeUploadedLogos($request));
        unset($validated['main_logo'], $validated['prepare_logo'], $validated['post_logo'], $validated['production_logo'], $validated['cgi_logo']);
        Client::create($validated);

        return back()->with('success', 'Client created successfully.');
    }

    public function update(Request $request, Client $client)
    {
        abort_if(!$request->user()->isSuperAdmin() && ($request->user()->isClient() || $request->user()->hasPostOnlyAccess()), 403);
        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'monthly_reels' => 'sometimes|required|integer|min:0|max:10000',
            'monthly_posts' => 'sometimes|required|integer|min:0|max:10000',
            'monthly_stories' => 'sometimes|required|integer|min:0|max:10000',
            'description' => 'nullable|string|max:1000',
            'main_logo' => 'nullable|image|mimes:jpeg,png,jpg,gif,svg,webp|max:2048',
            'prepare_logo' => 'nullable|image|mimes:png|max:2048',
            'post_logo' => 'nullable|image|mimes:png|max:2048',
            'production_logo' => 'nullable|image|mimes:png|max:2048',
            'print_primary_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'print_accent_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'print_reel_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'print_text_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'is_active' => 'boolean',
        ]);

        $validated = array_merge($this->withDefaultPrintColors($validated), $this->storeUploadedLogos($request, $client));
        unset($validated['main_logo'], $validated['prepare_logo'], $validated['post_logo'], $validated['production_logo'], $validated['cgi_logo']);
        $client->update($validated);

        return back()->with('success', 'Client updated successfully.');
    }

    public function destroy(Request $request, Client $client)
    {
        abort_if(!$request->user()->isSuperAdmin() && ($request->user()->isClient() || $request->user()->hasPostOnlyAccess()), 403);
        if ($client->users()->exists()) {
            return back()->withErrors([
                'error' => 'Cannot delete a client while client login accounts are still linked to it.',
            ]);
        }

        foreach (array_unique(array_filter([
            $client->logo_path,
            $client->main_logo_path,
            $client->prepare_logo_path,
            $client->post_logo_path,
            $client->production_logo_path,
            $client->cgi_logo_path,
        ])) as $path) {
            Storage::disk('public')->delete($path);
        }

        $client->delete();

        return back()->with('success', 'Client deleted successfully.');
    }

    private function storeUploadedLogos(Request $request, ?Client $client = null): array
    {
        $paths = [];

        foreach (self::LOGO_FIELDS as $input => $column) {
            if (! $request->hasFile($input)) {
                continue;
            }

            if ($client && $client->{$column}) {
                Storage::disk('public')->delete($client->{$column});
            }

            $paths[$column] = $request->file($input)->store('clients', 'public');
            \App\Support\DisplayLogo::generate($paths[$column]);
        }

        return $paths;
    }

    private function withDefaultPrintColors(array $validated, bool $fillMissing = false): array
    {
        foreach (self::PRINT_COLOR_DEFAULTS as $key => $default) {
            if (($fillMissing || array_key_exists($key, $validated)) && blank($validated[$key] ?? null)) {
                $validated[$key] = $default;
            }
        }

        return $validated;
    }
}
