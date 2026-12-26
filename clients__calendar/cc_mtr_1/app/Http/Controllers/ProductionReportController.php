<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\ProductionPlan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class ProductionReportController extends Controller
{
    private function filters(Request $request): array
    {
        abort_unless($request->user()->isSuperAdmin() || $request->user()->is_active, 403);
        $validated = $request->validate([
            'month' => 'sometimes|required|date_format:Y-m',
            'client_id' => 'nullable|integer|exists:clients,id',
            'status' => 'sometimes|in:all,pending,editing,posted,archived',
            'page' => 'sometimes|integer|min:1',
        ]);
        return ['month' => $validated['month'] ?? ($request->filled('start_date') ? \Carbon\Carbon::parse($request->input('start_date'))->format('Y-m') : now()->format('Y-m')), 'client_id' => $validated['client_id'] ?? '', 'status' => $validated['status'] ?? 'all'];
    }

    private function entries(array $filters)
    {
        $query = DB::table('production_entries as entries')
            ->join('production_plans as plans', 'plans.id', '=', 'entries.production_plan_id')
            ->join('clients', 'clients.id', '=', 'plans.client_id')
            ->where('clients.is_active', true)
            ->leftJoin('users as editors', 'editors.id', '=', 'entries.updated_by')
            ->when(request()->user()->isClient(), fn ($q) => $q->whereIn('clients.id', request()->user()->workspaceClients()->select('id')))
            ->where('plans.month', $filters['month'])
            ->when($filters['client_id'] !== '', fn ($q) => $q->where('clients.id', $filters['client_id']))
            ->select('entries.id', 'clients.id as client_id', 'clients.name as client_name', 'plans.month', 'entries.position',
                'entries.recording_name', 'entries.recorded_at', 'entries.editing', 'entries.posted', 'entries.notes',
                DB::raw('COALESCE(editors.name, CASE WHEN entries.updated_by IS NULL THEN (SELECT CASE WHEN actor_id IS NULL THEN actor END FROM production_entry_changes WHERE production_entry_id = entries.id ORDER BY id DESC LIMIT 1) END) AS editor_name'), 'editors.avatar as editor_avatar_path', 'entries.updated_at',
                DB::raw('CASE WHEN entries.position > COALESCE(plans.override_count, plans.source_count) THEN 1 ELSE 0 END AS archived'));
        if ($filters['status'] === 'archived') {
            $query->whereColumn('entries.position', '>', DB::raw('(COALESCE(plans.override_count, plans.source_count) + COALESCE(plans.extra_count, 0))'));
        } else {
            $query->whereColumn('entries.position', '<=', DB::raw('(COALESCE(plans.override_count, plans.source_count) + COALESCE(plans.extra_count, 0))'));
            if ($filters['status'] === 'pending') $query->where('entries.editing', false)->whereNotNull('entries.recording_name')->where('entries.recording_name', '<>', '');
            if ($filters['status'] === 'editing') $query->where('entries.editing', true);
            if ($filters['status'] === 'posted') $query->where('entries.posted', true);
        }
        return $query->orderBy('clients.name')->orderBy('entries.position')->orderBy('entries.id');
    }

    public function index(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin() || $request->user()->is_active, 403);
        return redirect()->route('reports.index', $request->query());
    }

    public function data(Request $request, bool $includeEntries = true): array
    {
        $filters = $this->filters($request);
        $clients = Client::query()->where('is_active', true)->when($request->user()->isClient(), fn ($q) => $q->whereIn('id', $request->user()->workspaceClients()->select('id')))->orderBy('name')->get(['id', 'name', 'monthly_reels', 'main_logo_path']);
        $firstMonth = $request->filled('start_date') ? \Carbon\Carbon::parse($request->input('start_date'))->startOfMonth() : \Carbon\Carbon::parse($filters['month'].'-01');
        $lastMonth = $request->filled('end_date') ? \Carbon\Carbon::parse($request->input('end_date'))->startOfMonth() : $firstMonth->copy();
        $months = [];
        for ($cursor = $firstMonth->copy(); $cursor->lte($lastMonth); $cursor->addMonth()) $months[] = $cursor->format('Y-m');

        $plans = ProductionPlan::whereIn('month', $months)->get(['client_id', 'month', 'source_count', 'override_count', 'extra_count'])->groupBy('client_id');
        $targets = \App\Models\ClientMonthlyTarget::whereIn('month', $months)->get()->groupBy('client_id');
        $counts = DB::table('production_entries as entries')->join('production_plans as plans', 'plans.id', '=', 'entries.production_plan_id')
            ->join('clients', 'clients.id', '=', 'plans.client_id')
            ->where('clients.is_active', true)
            ->leftJoin('client_monthly_targets as targets', function ($join) { $join->on('targets.client_id', '=', 'plans.client_id')->on('targets.month', '=', 'plans.month'); })
            ->where('entries.cancelled', false)
            ->whereNotNull('entries.recording_name')->where('entries.recording_name', '<>', '')
            ->when($request->filled('start_date'), fn ($q) => $q->whereDate('entries.recorded_at', '>=', $request->input('start_date')))
            ->when($request->filled('end_date'), fn ($q) => $q->whereDate('entries.recorded_at', '<=', $request->input('end_date')))
            ->when(!$request->filled('start_date') && !$request->filled('end_date'), fn ($q) => $q->whereIn('plans.month', $months))
            ->when($filters['status'] === 'pending', fn ($q) => $q->where('entries.editing', false))
            ->when($filters['status'] === 'editing', fn ($q) => $q->where('entries.editing', true))
            ->when($filters['status'] === 'posted', fn ($q) => $q->where('entries.posted', true))
            ->groupBy('plans.client_id')->select('plans.client_id')
            ->selectRaw('SUM(CASE WHEN entries.position <= (COALESCE(plans.override_count, plans.source_count, targets.reels, clients.monthly_reels) + COALESCE(plans.extra_count, 0)) THEN 1 ELSE 0 END) AS saved')
            ->selectRaw('SUM(CASE WHEN entries.position <= (COALESCE(plans.override_count, plans.source_count, targets.reels, clients.monthly_reels) + COALESCE(plans.extra_count, 0)) AND entries.editing = 1 THEN 1 ELSE 0 END) AS editing')
            ->selectRaw('SUM(CASE WHEN entries.position <= (COALESCE(plans.override_count, plans.source_count, targets.reels, clients.monthly_reels) + COALESCE(plans.extra_count, 0)) AND entries.posted = 1 THEN 1 ELSE 0 END) AS posted')
            ->selectRaw('SUM(CASE WHEN entries.position <= (COALESCE(plans.override_count, plans.source_count, targets.reels, clients.monthly_reels) + COALESCE(plans.extra_count, 0)) AND entries.editing = 1 AND entries.posted = 0 THEN 1 ELSE 0 END) AS edited_unposted')
            ->selectRaw("SUM(CASE WHEN entries.position <= (COALESCE(plans.override_count, plans.source_count, targets.reels, clients.monthly_reels) + COALESCE(plans.extra_count, 0)) AND entries.editing = 0 AND entries.recording_name IS NOT NULL AND entries.recording_name <> '' THEN 1 ELSE 0 END) AS pending")
            ->selectRaw('SUM(CASE WHEN entries.position > (COALESCE(plans.override_count, plans.source_count, targets.reels, clients.monthly_reels) + COALESCE(plans.extra_count, 0)) THEN 1 ELSE 0 END) AS archived')
            ->get()->keyBy('client_id');
        $summary = $clients->filter(fn ($client) => $filters['client_id'] === '' || $client->id == $filters['client_id'])->map(function ($client) use ($plans, $counts, $months, $targets) {
            $clientPlans = $plans->get($client->id, collect())->keyBy('month');
            $clientTargets = $targets->get($client->id, collect())->keyBy('month');
            $planned = collect($months)->sum(fn ($month) => $clientPlans->get($month)?->override_count ?? $clientPlans->get($month)?->source_count ?? $clientTargets->get($month)?->reels ?? $client->monthly_reels);
            $extra = (int) collect($months)->sum(fn ($month) => $clientPlans->get($month)?->extra_count ?? 0);
            $count = $counts->get($client->id);
            return ['id' => $client->id, 'name' => $client->name, 'logo_url' => $client->main_logo_url, 'planned' => $planned, 'extra' => $extra,
                'saved' => (int) ($count->saved ?? 0), 'editing' => (int) ($count->editing ?? 0), 'posted' => (int) ($count->posted ?? 0),
                'edited_unposted' => (int) ($count->edited_unposted ?? 0),
                'unsaved' => max(0, $planned + $extra - (int) ($count->saved ?? 0)), 'pending' => (int) ($count->pending ?? 0),
                'archived' => (int) ($count->archived ?? 0)];
        })->values();
        $totals = collect(['planned', 'extra', 'saved', 'editing', 'posted', 'edited_unposted', 'unsaved', 'pending', 'archived'])->mapWithKeys(fn ($key) => [$key => $summary->sum($key)])->all();
        return [
            'filters' => $filters, 'clients' => $clients->map(fn ($client) => ['id' => $client->id, 'name' => $client->name, 'logo_url' => $client->main_logo_url]), 'summary' => $summary, 'totals' => $totals,
            'entries' => !$includeEntries ? null : $this->entries($filters)->paginate(20)->withQueryString()->through(function ($entry) {
                $entry->editor_avatar = $entry->editor_avatar_path ? \Illuminate\Support\Facades\Storage::disk('public')->url($entry->editor_avatar_path) : null;
                unset($entry->editor_avatar_path);
                return $entry;
            }), 'timezone' => config('app.timezone'),
        ];
    }

    public function export(Request $request)
    {
        $filters = $this->filters($request);
        $query = $this->entries($filters);
        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Client', 'Plan month', 'Row', 'Recording', 'Recording date/time', 'Editing', 'POSTED', 'Note', 'Last editor', 'Saved at', 'Archived'], ',', '"', '');
            foreach ($query->cursor() as $row) {
                $values = [$row->client_name, $row->month, $row->position, $row->recording_name, $row->recorded_at,
                    $row->editing ? 'Yes' : 'No', $row->posted ? 'Yes' : 'No', $row->notes, $row->editor_name, $row->updated_at, $row->archived ? 'Yes' : 'No'];
                $safe = array_map(function ($value) {
                    $value = (string) ($value ?? '');
                    return preg_match('/^(?:\s*[=+@-]|[\t\r\n])/u', $value) ? "'".$value : $value;
                }, $values);
                fputcsv($out, $safe, ',', '"', '');
            }
            fclose($out);
        }, 'Production Team - '.$filters['month'].'.csv', ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'private, no-store']);
    }
}
