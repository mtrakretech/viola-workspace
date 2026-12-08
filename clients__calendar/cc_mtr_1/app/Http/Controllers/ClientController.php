<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Support\ClientAssetAccess;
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
        abort_unless(ClientAssetAccess::canBrowse($user), 403);
        $clientQuery = ($user->isSuperAdmin() || ClientAssetAccess::isStaff($user)) ? Client::query() : $user->workspaceClients();
        $clients = $clientQuery->orderBy('name')->get();

        return Inertia::render('Clients/Index', [
            'clients' => $clients,
            'folderAssets' => (ClientAssetAccess::canDownload($user))
                ? DB::table('workspace_client_assets')->whereIn('client_id', ($user->isSuperAdmin() || ClientAssetAccess::isStaff($user) ? $clients : $clients->where('is_active', true))->modelKeys())->orderByDesc('id')->get(['id', 'client_id', 'category', 'name'])->groupBy('client_id')
                : (object) [],
            'canDownloadFolderAssets' => ClientAssetAccess::canDownload($user),
        ]);
    }

    /**
     * Production plans keep their own copy of the monthly Reels target. Re-point the plans that follow the target
     * (no manual override, no month-specific target) so a changed number shows everywhere. Earlier months and all
     * saved entries stay as they are; rows beyond a smaller target are archived, not deleted.
     */
    private function syncProductionPlans(Client $client, int $reels, string $fromMonth, bool $onlyThisMonth = false): void
    {
        $special = DB::table('client_monthly_targets')->where('client_id', $client->id)->pluck('month')->all();
        $plans = \App\Models\ProductionPlan::query()->where('client_id', $client->id)->whereNull('override_count')
            ->when($onlyThisMonth, fn ($q) => $q->where('month', $fromMonth), fn ($q) => $q->where('month', '>=', $fromMonth))->get();
        foreach ($plans as $plan) {
            if (! $onlyThisMonth && in_array($plan->month, $special, true)) continue;
            if ($plan->source_count !== $reels) $plan->update(['source_count' => $reels]);
        }
    }

    public function updateMonthlyTarget(Request $request, Client $client)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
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
        $this->syncProductionPlans($client, (int) $validated['reels'], $validated['month'], true);
        return back()->with('success', 'Monthly client targets saved.');
    }

    public function show(Request $request, Client $client)
    {
        $user = $request->user();
        abort_unless(ClientAssetAccess::canRead($user, $client), 403);
        $through=(int)DB::table('workspace_section_updates')->where('section','Client Assets')->where('client_id',$client->id)->max('id');
        DB::table('workspace_section_reads')->upsert([['user_id'=>$user->id,'section'=>'Client Assets:'.$client->id,'last_id'=>$through]],['user_id','section'],['last_id']);
        return Inertia::render('Clients/Show', [
            'client' => $client,
            'canDownloadAssets' => ClientAssetAccess::canDownload($user),
            'assets' => DB::table('workspace_client_assets')->where('client_id', $client->id)->orderByDesc('id')->selectRaw("CASE WHEN path = '' THEN 1 ELSE 0 END AS is_entry")->addSelect(ClientAssetAccess::canDownload($user)
                ? ['id', 'category', 'name', 'relative_path', 'content'] : ['id', 'category', 'name', 'relative_path'])->get(),
        ]);
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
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
        $client = Client::create($validated);
        \App\Services\WorkspaceSectionNotification::added($request->user(), 'کڕیارەکان', $client->name, '/clients-calendar/clients/'.$client->id, $client->id);

        return back()->with('success', 'Client created successfully.');
    }

    public function update(Request $request, Client $client)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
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
        if (array_key_exists('monthly_reels', $validated)) $this->syncProductionPlans($client, (int) $validated['monthly_reels'], now()->format('Y-m'));

        return back()->with('success', 'Client updated successfully.');
    }

    public function destroy(Request $request, Client $client)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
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
