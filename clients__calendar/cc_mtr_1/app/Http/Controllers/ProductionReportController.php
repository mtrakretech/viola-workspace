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
        abort_unless($request->user()->isSuperAdmin(), 403);
        $validated = $request->validate([
            'month' => 'sometimes|required|date_format:Y-m',
            'client_id' => 'nullable|integer|exists:clients,id',
            'status' => 'sometimes|in:all,pending,editing,posted,archived',
            'page' => 'sometimes|integer|min:1',
        ]);
        return ['month' => $validated['month'] ?? now()->format('Y-m'), 'client_id' => $validated['client_id'] ?? '', 'status' => $validated['status'] ?? 'all'];
    }

    private function entries(array $filters)
    {
        $query = DB::table('production_entries as entries')
            ->join('production_plans as plans', 'plans.id', '=', 'entries.production_plan_id')
            ->join('clients', 'clients.id', '=', 'plans.client_id')
            ->leftJoin('users as editors', 'editors.id', '=', 'entries.updated_by')
            ->where('plans.month', $filters['month'])
            ->when($filters['client_id'] !== '', fn ($q) => $q->where('clients.id', $filters['client_id']))
            ->select('entries.id', 'clients.id as client_id', 'clients.name as client_name', 'plans.month', 'entries.position',
                'entries.recording_name', 'entries.recorded_at', 'entries.editing', 'entries.posted', 'entries.notes',
                'editors.name as editor_name', 'entries.updated_at',
                DB::raw('CASE WHEN entries.position > COALESCE(plans.override_count, plans.source_count) THEN 1 ELSE 0 END AS archived'));
        if ($filters['status'] === 'archived') {
            $query->whereColumn('entries.position', '>', DB::raw('COALESCE(plans.override_count, plans.source_count)'));
        } else {
            $query->whereColumn('entries.position', '<=', DB::raw('COALESCE(plans.override_count, plans.source_count)'));
            if ($filters['status'] === 'pending') $query->where('entries.editing', false)->whereNotNull('entries.recording_name')->where('entries.recording_name', '<>', '');
            if ($filters['status'] === 'editing') $query->where('entries.editing', true);
            if ($filters['status'] === 'posted') $query->where('entries.posted', true);
        }
        return $query->orderBy('clients.name')->orderBy('entries.position')->orderBy('entries.id');
    }

    public function index(Request $request)
    {
        $filters = $this->filters($request);
        $clients = Client::orderBy('name')->get(['id', 'name', 'monthly_reels', 'main_logo_path']);
        $plans = ProductionPlan::where('month', $filters['month'])->get(['client_id', 'source_count', 'override_count'])->keyBy('client_id');
        $counts = DB::table('production_entries as entries')->join('production_plans as plans', 'plans.id', '=', 'entries.production_plan_id')
            ->where('plans.month', $filters['month'])->groupBy('plans.client_id')->select('plans.client_id')
            ->selectRaw('SUM(CASE WHEN entries.position <= COALESCE(plans.override_count, plans.source_count) THEN 1 ELSE 0 END) AS saved')
            ->selectRaw('SUM(CASE WHEN entries.position <= COALESCE(plans.override_count, plans.source_count) AND entries.editing = 1 THEN 1 ELSE 0 END) AS editing')
            ->selectRaw('SUM(CASE WHEN entries.position <= COALESCE(plans.override_count, plans.source_count) AND entries.posted = 1 THEN 1 ELSE 0 END) AS posted')
            ->selectRaw("SUM(CASE WHEN entries.position <= COALESCE(plans.override_count, plans.source_count) AND entries.editing = 0 AND entries.recording_name IS NOT NULL AND entries.recording_name <> '' THEN 1 ELSE 0 END) AS pending")
            ->selectRaw('SUM(CASE WHEN entries.position > COALESCE(plans.override_count, plans.source_count) THEN 1 ELSE 0 END) AS archived')
            ->get()->keyBy('client_id');
        $summary = $clients->filter(fn ($client) => $filters['client_id'] === '' || $client->id == $filters['client_id'])->map(function ($client) use ($plans, $counts) {
            $planned = $plans->get($client->id)?->rowCount() ?? $client->monthly_reels;
            $count = $counts->get($client->id);
            return ['id' => $client->id, 'name' => $client->name, 'logo_url' => $client->main_logo_url, 'planned' => $planned,
                'saved' => (int) ($count->saved ?? 0), 'editing' => (int) ($count->editing ?? 0), 'posted' => (int) ($count->posted ?? 0),
                'unsaved' => max(0, $planned - (int) ($count->saved ?? 0)), 'pending' => (int) ($count->pending ?? 0),
                'archived' => (int) ($count->archived ?? 0)];
        })->values();
        $totals = collect(['planned', 'saved', 'editing', 'posted', 'unsaved', 'pending', 'archived'])->mapWithKeys(fn ($key) => [$key => $summary->sum($key)])->all();
        return Inertia::render('Reports/ProductionTeam', [
            'filters' => $filters, 'clients' => $clients->map(fn ($client) => ['id' => $client->id, 'name' => $client->name, 'logo_url' => $client->main_logo_url]), 'summary' => $summary, 'totals' => $totals,
            'entries' => $this->entries($filters)->paginate(20)->withQueryString(), 'timezone' => config('app.timezone'),
        ]);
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
