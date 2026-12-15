<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\User;
use App\Services\RoleTaskNotification;
use App\Models\ProductionPlan;
use App\Models\ProductionEntry;
use App\Models\ClientMonthlyTarget;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

class ProductionTeamController extends Controller
{
    private function recordingCredits($entries): array
    {
        $named = $entries->filter(fn ($entry) => trim((string) $entry->recording_name) !== '')->keyBy('id');
        if ($named->isEmpty()) return [];

        $registrations = DB::table('production_entry_changes')->whereIn('production_entry_id', $named->keys())
            ->whereNotNull('changes->recording_name')->orderByDesc('created_at')->orderByDesc('id')
            ->get(['production_entry_id', 'actor_id', 'actor', 'changes'])
            ->groupBy('production_entry_id')->mapWithKeys(function ($changes, $id) use ($named) {
                $name = trim($named[$id]->recording_name);
                foreach ($changes as $event) {
                    $change = data_get(json_decode($event->changes, true), 'recording_name');
                    if (trim((string) ($change['after'] ?? '')) !== $name) break;
                    $name = trim((string) ($change['before'] ?? ''));
                    if ($name === '') return [$id => $event];
                }

                return [];
            });
        $people = User::whereIn('id', $registrations->pluck('actor_id')->filter())
            ->orWhereIn('name', $registrations->whereNull('actor_id')->pluck('actor'))
            ->get(['id', 'name', 'avatar']);
        $byId = $people->keyBy('id');
        $byName = $people->groupBy('name');

        return $registrations->mapWithKeys(function ($change, $id) use ($byId, $byName) {
            $matches = $byName->get($change->actor);
            $person = $change->actor_id ? $byId->get($change->actor_id) : ($matches?->count() === 1 ? $matches->first() : null);
            return [$id => ['name' => $person?->name ?? $change->actor, 'avatar' => $person?->avatar_url]];
        })->all();
    }

    public function index(Request $request)
    {
        $request->validate([
            'start_date' => 'sometimes|required|date_format:Y-m-d',
            'end_date' => 'sometimes|required|date_format:Y-m-d|after_or_equal:start_date',
            'month' => 'sometimes|required|date_format:Y-m',
        ]);
        if ($request->filled('month') && ! $request->filled('start_date') && ! $request->filled('end_date')) {
            $start = Carbon::createFromFormat('Y-m', $request->input('month'))->startOfMonth();
            $end = $start->copy()->endOfMonth();
        } else {
            $start = Carbon::parse($request->input('start_date', now()->startOfMonth()->toDateString()))->startOfDay();
            $end = Carbon::parse($request->input('end_date', now()->endOfMonth()->toDateString()))->endOfDay();
        }
        $startDate = $start->toDateString();
        $endDate = $end->toDateString();
        $firstMonth = $start->format('Y-m');
        $lastMonth = $end->format('Y-m');
        // Include the selected plan months plus any older/newer plan containing a
        // recording whose actual shoot date falls in the requested date range.
        $plansByClient = ProductionPlan::query()
            ->where(fn ($q) => $q->whereBetween('month', [$firstMonth, $lastMonth])
                ->orWhereHas('entries', fn ($entries) => $entries->whereBetween('recorded_at', [$start, $end])))
            ->with(['entries' => fn ($entries) => $entries->whereBetween('recorded_at', [$start, $end])->with('editor:id,name,avatar')])->get()->groupBy('client_id');
        $targets = ClientMonthlyTarget::whereBetween('month', [$firstMonth, $lastMonth])->get()->groupBy('client_id');
        $allClients = Client::query()->where('is_active', true)->orderBy('name')->get()->keyBy('id');
        $pendingEntries = fn ($query) => $query->where('posted', false)->where('cancelled', false)
            ->whereNotNull('recording_name')->where('recording_name', '!=', '');
        $pendingPlans = ProductionPlan::query()->whereHas('entries', $pendingEntries)->with(['entries' => fn ($query) => $pendingEntries($query)->with('editor:id,name,avatar')])->get();
        $recordingCredits = $this->recordingCredits($pendingPlans->flatMap->entries->concat(
            $plansByClient->flatten(1)->flatMap->entries
        ));
        $allTargets = ClientMonthlyTarget::query()->whereIn('client_id', $pendingPlans->pluck('client_id')->unique())
            ->whereIn('month', $pendingPlans->pluck('month')->unique())->get()->groupBy('client_id');
        $logoUrls = $allClients->map(fn ($client) => $client->main_logo_url);
        $pendingEditing = $pendingPlans->flatMap(function ($plan) use ($allClients, $allTargets, $logoUrls, $recordingCredits) {
                $client = $allClients->get($plan->client_id);
                if (! $client) return collect();
                $rowCount = $plan->override_count ?? $plan->source_count
                    ?? $allTargets->get($client->id, collect())->firstWhere('month', $plan->month)?->reels ?? $client->monthly_reels;
                $rowCount += (int) $plan->extra_count;
                return $plan->entries->filter(fn ($entry) => $entry->position <= $rowCount && trim((string) $entry->recording_name) !== '')
                    ->map(fn ($entry) => [
                        'editing' => (bool) $entry->editing,
                        'editor_name' => $entry->editor?->name, 'editor_avatar' => $entry->editor?->avatar_url,
                        'recorded_by' => $recordingCredits[$entry->id] ?? null,
                        'client_id' => $client->id, 'client_name' => $client->name, 'logo_url' => $logoUrls->get($client->id),
                        'month' => $plan->month, 'position' => $entry->position,
                        'date' => $entry->recorded_at?->toDateString(), 'recording_name' => $entry->recording_name, 'notes' => $entry->notes,
                        'xam_changed_at' => $entry->xam_changed_at?->timezone('Asia/Baghdad')->format('Y-m-d H:i'),
                    ]);
            })->sortBy(fn ($entry) => $entry['date'] ?? '9999-12-31')->values();
        $planMonths = collect();
        $cursor = $start->copy()->startOfMonth();
        $last = $end->copy()->startOfMonth();
        while ($cursor <= $last) { $planMonths->push($cursor->format('Y-m')); $cursor->addMonth(); }
        $clientRows = $allClients->map(function ($client) use ($plansByClient, $targets, $startDate, $endDate, $logoUrls, $planMonths, $recordingCredits) {
            $plans = $plansByClient->get($client->id, collect());
            $planInfo = $plans->map(function ($plan) use ($client, $targets, $startDate, $endDate) {
                $target = $targets->get($client->id, collect())->firstWhere('month', $plan->month);
                $rowCount = ($plan->override_count ?? $plan->source_count ?? $target?->reels ?? $client->monthly_reels) + (int) $plan->extra_count;
                $entries = $plan->entries->filter(fn ($entry) => $entry->recorded_at && $entry->recorded_at->toDateString() >= $startDate
                    && $entry->recorded_at->toDateString() <= $endDate);
                return ['plan' => $plan, 'row_count' => $rowCount, 'entries' => $entries,
                    'active_entries' => $entries->filter(fn ($entry) => $entry->position <= $rowCount)];
            });
            $planned = $planMonths->sum(function ($month) use ($plans, $targets, $client) {
                $plan = $plans->firstWhere('month', $month);
                if ($plan) return $plan->rowCount();
                return $targets->get($client->id, collect())->firstWhere('month', $month)?->reels ?? $client->monthly_reels;
            });
            $recordings = $planInfo->flatMap(function ($info) use ($recordingCredits) {
                return $info['entries']->filter(fn ($entry) => trim((string) $entry->recording_name) !== '')
                    ->map(fn ($entry) => [
                        'month' => $info['plan']->month, 'position' => $entry->position,
                        'recording_name' => $entry->recording_name,
                        'recorded_at' => $entry->recorded_at->toDateString(),
                        'editing' => (bool) $entry->editing, 'posted' => (bool) $entry->posted,
                        'cancelled' => (bool) $entry->cancelled,
                        'archived' => $entry->position > $info['row_count'],
                        'xam_changed_at' => $entry->xam_changed_at?->timezone('Asia/Baghdad')->format('Y-m-d H:i'),
                        'editing_at' => $entry->editing_at?->timezone('Asia/Baghdad')->format('Y-m-d H:i'),
                        'posted_at' => $entry->posted_at?->timezone('Asia/Baghdad')->format('Y-m-d H:i'),
                        'editor_name' => $entry->editor?->name,
                        'recorded_by' => $recordingCredits[$entry->id] ?? null,
                    ]);
            })->sortBy('recorded_at')->values();
            $dated = $planInfo->sum(fn ($info) => $info['active_entries']->filter(fn ($entry) => !$entry->cancelled)->count());
            $posted = $planInfo->sum(fn ($info) => $info['active_entries']
                ->filter(fn ($entry) => $entry->posted && !$entry->cancelled)->count());
            $needsEditing = $recordings->filter(fn ($entry) => ! $entry['editing'] && ! $entry['cancelled'] && ! $entry['archived'])->map(fn ($entry) => [
                'month' => $entry['month'], 'position' => $entry['position'], 'date' => $entry['recorded_at'],
                'recording_name' => $entry['recording_name'], 'xam_changed_at' => $entry['xam_changed_at'],
            ])->values();

            return [
                'id' => $client->id, 'name' => $client->name, 'is_active' => $client->is_active,
                'logo_url' => $logoUrls->get($client->id), 'primary_color' => $client->print_primary_color,
                'reel_target' => $client->monthly_reels,
                'extra_count' => (int) $plans->sum('extra_count'),
                'row_count' => $planned, 'saved_count' => $dated, 'posted_count' => $posted,
                'recordings' => $recordings->all(), 'needs_editing' => $needsEditing->all(),
            ];
        })->filter(fn ($client) => $client['row_count'] > 0 || count($client['recordings']) > 0)
            ->sort(fn ($a, $b) => ((int) $b['is_active'] <=> (int) $a['is_active']) ?: strcasecmp($a['name'], $b['name']))
            ->values();

        return Inertia::render('ProductionTeam/Index', [
            'startDate' => $startDate,
            'endDate' => $endDate,
            'clients' => $clientRows,
            'pendingEditing' => $pendingEditing->where('editing', false)->values(),
            'pendingPosting' => $pendingEditing->where('editing', true)->values(),
        ]);
    }

    public function show(Request $request, Client $client)
    {
        abort_unless($client->is_active, 404);
        $month = $this->month($request);
        $clientPlans = ProductionPlan::query()->where('client_id', $client->id)
            ->with('entries.editor:id,name,avatar')->get();
        $recordingCredits = $this->recordingCredits($clientPlans->flatMap->entries);
        $allXams = $clientPlans->flatMap(function ($plan) use ($recordingCredits) {
                $rowCount = $plan->rowCount();
                $archivedIndexes = $plan->entries->filter(fn ($entry) => $entry->position > $rowCount)
                    ->sortBy('position')->values()->mapWithKeys(fn ($entry, $index) => [$entry->id => $index]);

                return $plan->entries->filter(fn ($entry) => trim((string) $entry->recording_name) !== '')
                    ->map(function ($entry) use ($plan, $rowCount, $archivedIndexes, $recordingCredits) {
                        if ($entry->position <= $rowCount) {
                            $page = intdiv($entry->position - 1, 20) + 1;
                        } else {
                            $archivedIndex = $archivedIndexes->get($entry->id, 0);
                            $firstArchivedPage = intdiv($rowCount, 20) + 1;
                            $firstArchivedPageCapacity = 20 - ($rowCount % 20);
                            $page = $firstArchivedPage + ($archivedIndex < $firstArchivedPageCapacity
                                ? 0
                                : 1 + intdiv($archivedIndex - $firstArchivedPageCapacity, 20));
                        }

                        return [
                            'month' => $plan->month,
                            'position' => $entry->position,
                            'page' => $page,
                            'recording_name' => $entry->recording_name,
                            'recorded_at' => $entry->recorded_at?->toDateString(),
                            'editing' => (bool) $entry->editing,
                            'posted' => (bool) $entry->posted,
                            'cancelled' => (bool) $entry->cancelled,
                            'archived' => $entry->position > $rowCount,
                            'editor_name' => $entry->editor?->name,
                            'recorded_by' => $recordingCredits[$entry->id] ?? null,
                        ];
                    });
            })->sortBy(fn ($entry) => ($entry['recorded_at'] ?? '0000-00-00').' '.$entry['month'].' '.$entry['position'])->values();
        $request->validate(['page' => 'sometimes|integer|min:1']);
        $plan = ProductionPlan::where('client_id', $client->id)->where('month', $month)->first();
        $monthlyTarget = ClientMonthlyTarget::where('client_id', $client->id)->where('month', $month)->first();
        $monthlyReels = $monthlyTarget?->reels ?? $client->monthly_reels;
        $count = $plan?->rowCount() ?? $monthlyReels;
        $packageCount = $plan?->packageCount() ?? $monthlyReels;
        $archivedCount = $plan?->entries()->where('position', '>', $count)->count() ?? 0;
        $total = $count + $archivedCount;
        // An outstanding XAM may belong to a different plan month than its recording date.
        // Open its actual plan when the requested month has no rows, without changing data.
        if ($total === 0) {
            $pending = $allXams->first(fn ($entry) => !$entry['archived'] && !$entry['cancelled'] && !$entry['posted']);
            if ($pending && $pending['month'] !== $month) {
                return redirect('/clients-calendar/production-team/'.$client->id.'?'.http_build_query([
                    'month' => $pending['month'], 'page' => $pending['page'],
                ]).'#production-row-'.$pending['position']);
            }
        }
        $pageCount = max(1, (int) ceil($total / 20));
        $page = min((int) $request->input('page', 1), $pageCount);
        $start = ($page - 1) * 20 + 1;
        $end = min($page * 20, $count);
        $saved = $plan?->entries()->with('editor:id,name,avatar')->whereBetween('position', [$start, $end])->get()->keyBy('position') ?? collect();
        $positions = $start <= $end ? range($start, $end) : [];
        $archivedOffset = max(0, ($page - 1) * 20 - $count);
        $archivedEntries = $plan?->entries()->with('editor:id,name,avatar')->where('position', '>', $count)->orderBy('position')
            ->offset($archivedOffset)->limit(20 - count($positions))->get() ?? collect();
        foreach ($archivedEntries as $entry) {
            $positions[] = $entry->position;
            $saved->put($entry->position, $entry);
        }
        $changes = DB::table('production_entry_changes')->whereIn('production_entry_id', $saved->pluck('id'))->orderByDesc('id')->get()->groupBy('production_entry_id');
        $people = User::whereIn('id', $changes->flatten(1)->pluck('actor_id')->filter())->orWhereIn('name', $changes->flatten(1)->whereNull('actor_id')->pluck('actor')->unique())->get(['id', 'name', 'avatar']);
        $rows = [];
        foreach ($positions as $position) {
            $entry = $saved->get($position);
            $rows[] = [
                'can_edit' => $request->user()->isSuperAdmin() || (!$request->user()->isClient() && $request->user()->hasRole('production-team')) || !$entry || $entry->updated_by === $request->user()->id,
                'position' => $position, 'recording_name' => $entry?->recording_name ?? '',
                'recorded_at' => $entry?->recorded_at?->format('Y-m-d') ?? '',
                'editing' => $entry?->editing ?? false, 'posted' => $entry?->posted ?? false, 'cancelled' => $entry?->cancelled ?? false,
                'editing_at' => $entry?->editing_at?->timezone('Asia/Baghdad')->format('Y-m-d H:i:s'),
                'posted_at' => $entry?->posted_at?->timezone('Asia/Baghdad')->format('Y-m-d H:i:s'),
                'cancelled_at' => $entry?->cancelled_at?->timezone('Asia/Baghdad')->format('Y-m-d H:i:s'),
                'notes' => $entry?->notes ?? '', 'version' => $entry?->version ?? 0,
                'archived' => $position > $count,
                'extra' => $position > $packageCount && $position <= $count,
                'editor_name' => $entry?->editor?->name,
                'editor_avatar' => $entry?->editor?->avatar_url,
                'activity' => $entry ? ($changes->get($entry->id) ?? collect())->map(function ($item) use ($people) {
                    $matches = $item->actor_id ? $people->where('id', $item->actor_id) : $people->where('name', $item->actor);
                    $person = $matches->count() === 1 ? $matches->first() : null;
                    return ['actor_id' => $person?->id, 'actor' => $person?->name ?? $item->actor,
                        'avatar' => $person?->avatar_url, 'changes' => json_decode($item->changes, true) ?: []];
                })->all() : [],
                'saved_at' => $entry?->updated_at?->format('Y-m-d H:i'),
            ];
        }
        return Inertia::render('ProductionTeam/Show', [
            'client' => ['id' => $client->id, 'name' => $client->name, 'is_active' => $client->is_active,
                'logo_url' => $client->main_logo_url,
                'monthly_reels' => $monthlyReels, 'long_term_monthly_reels' => $client->monthly_reels],
            'month' => $month, 'rowCount' => $count, 'overrideCount' => $plan?->override_count, 'extraCount' => (int) ($plan?->extra_count ?? 0),
            'sourceCount' => $plan?->source_count ?? $client->monthly_reels,
            'rows' => $rows, 'allXams' => $allXams, 'page' => $page, 'pageCount' => $pageCount,
            'canFill' => $request->user()->isSuperAdmin() || (!$request->user()->isClient() && ($request->user()->hasRole('production-team') || $request->user()->hasRole('manager')) && $request->user()->hasPermission('fill-production-team')),
        ]);
    }

    public function addExtra(Request $request, Client $client)
    {
        abort_unless($client->is_active, 404);
        abort_unless($request->user()->isSuperAdmin() || (!$request->user()->isClient() && ($request->user()->hasRole('production-team') || $request->user()->hasRole('manager'))), 403);
        $month = $this->month($request);
        $position = DB::transaction(function () use ($client, $month) {
            $lockedClient = Client::whereKey($client->id)->lockForUpdate()->firstOrFail();
            $target = ClientMonthlyTarget::where('client_id', $client->id)->where('month', $month)->first();
            $plan = ProductionPlan::firstOrCreate(['client_id' => $client->id, 'month' => $month], ['source_count' => $target?->reels ?? $lockedClient->monthly_reels]);
            $plan = ProductionPlan::whereKey($plan->id)->lockForUpdate()->firstOrFail();
            abort_if($plan->rowCount() >= 10000, 422, 'This month has reached its recording limit.');
            $plan->update(['extra_count' => (int) $plan->extra_count + 1]);
            return $plan->rowCount();
        });
        return redirect('/clients-calendar/production-team/'.$client->id.'?'.http_build_query(['month' => $month, 'page' => intdiv($position - 1, 20) + 1]))
            ->with('success', 'Extra video added.');
    }

    public function updatePlan(Request $request, Client $client)
    {
        abort_unless($client->is_active, 404);
        abort_unless($request->user()->isSuperAdmin() || (!$request->user()->isClient() && $request->user()->hasRole('production-team')), 403);
        $month = $this->month($request);
        $validated = $request->validate(['action' => 'sometimes|in:set,add', 'override_count' => 'present|nullable|integer|min:0|max:10000', 'add_count' => 'sometimes|integer|min:1|max:10000']);
        DB::transaction(function () use ($client, $month, $validated) {
            $lockedClient = Client::whereKey($client->id)->lockForUpdate()->firstOrFail();
            $monthlyTarget = ClientMonthlyTarget::where('client_id', $client->id)->where('month', $month)->first();
            $source = $monthlyTarget?->reels ?? $lockedClient->monthly_reels;
            $plan = ProductionPlan::where(['client_id' => $client->id, 'month' => $month])->first();
            if (($validated['action'] ?? 'set') === 'add') {
                $current = $plan?->rowCount() ?? $source;
                $override = $current + (int) $validated['add_count'];
            } else {
                $override = $validated['override_count'];
            }
            ProductionPlan::updateOrCreate(['client_id' => $client->id, 'month' => $month], ['source_count' => $source, 'override_count' => $override]);
        });
        return back()->with('success', 'Monthly production plan updated. Existing entries are preserved.');
    }

    public function updateEntry(Request $request, Client $client, ?int $position = null)
    {
        abort_unless($client->is_active, 404);
        abort_unless($request->user()->isSuperAdmin() || (!$request->user()->isClient() && ($request->user()->hasRole('production-team') || $request->user()->hasRole('manager'))), 403);
        $month = $this->month($request);
        $validated = $request->validate([
            'recording_name' => $position === null ? 'required|string|max:255' : 'nullable|required_with:recorded_at|string|max:255',
            'recorded_at' => $position === null ? 'required|date_format:Y-m-d' : 'present|nullable|date_format:Y-m-d',
            'editing' => 'required|boolean', 'posted' => 'required|boolean',
            'cancelled' => 'required|boolean',
            'notes' => 'nullable|string|max:2000', 'version' => 'required|integer|min:0',
        ]);
        DB::transaction(function () use ($client, $month, $position, $validated, $request) {
            $lockedClient = Client::whereKey($client->id)->lockForUpdate()->firstOrFail();
            $monthlyTarget = ClientMonthlyTarget::where('client_id', $client->id)->where('month', $month)->first();
            $plan = ProductionPlan::firstOrCreate(['client_id' => $client->id, 'month' => $month], ['source_count' => $monthlyTarget?->reels ?? $lockedClient->monthly_reels]);
            // Lock the parent so concurrent team saves/count changes cannot create conflicting entries.
            $plan = ProductionPlan::whereKey($plan->id)->lockForUpdate()->firstOrFail();
            if ($position === null) {
                $occupied = $plan->entries()->pluck('position')->flip();
                for ($position = 1; $position <= $plan->rowCount() && $occupied->has($position); $position++) {}
                abort_if($position > 10000, 422, 'This month has reached its recording limit.');
                if ($position > $plan->rowCount()) {
                    // Preserve archived entries while extending the plan.
                    while ($occupied->has($position)) $position++;
                    abort_if($position > 10000, 422, 'This month has reached its recording limit.');
                    $plan->update(['override_count' => $position]);
                }
            }
            abort_if($position < 1 || $position > $plan->rowCount(), 403, 'This row is outside the active monthly plan.');
            $entry = $plan->entries()->where('position', $position)->first();
            abort_unless($request->user()->isSuperAdmin() || (!$request->user()->isClient() && $request->user()->hasRole('production-team')) || !$entry || $entry->updated_by === $request->user()->id, 403);
            if (($entry?->version ?? 0) !== $validated['version']) {
                throw ValidationException::withMessages(['version' => 'Someone else updated this row. Refresh the page before saving.']);
            }
            $before = $entry ? array_merge($entry->only(['editing', 'posted', 'cancelled', 'recording_name']), ['recorded_at' => $entry->recorded_at?->format('Y-m-d')]) : [];
            $payload = array_merge($validated, ['position' => $position, 'updated_by' => $request->user()->id, 'version' => ($entry?->version ?? 0) + 1]);
            foreach (['editing', 'posted', 'cancelled'] as $status) {
                $changed = (bool) ($before[$status] ?? false) !== (bool) $validated[$status];
                $timeField = $status.'_at';
                if ($changed) $payload[$timeField] = $validated[$status] ? now('Asia/Baghdad') : null;
                elseif ($entry) $payload[$timeField] = $entry->{$timeField};
            }
            $payload['xam_changed_at'] = (string) ($before['recording_name'] ?? '') !== (string) ($validated['recording_name'] ?? '')
                ? (trim((string) ($validated['recording_name'] ?? '')) !== '' ? now('Asia/Baghdad') : null)
                : $entry?->xam_changed_at;
            if ($entry) $entry->update($payload);
            else $entry = $plan->entries()->create($payload);
            $changes = [];
            foreach (['recorded_at', 'recording_name', 'editing', 'posted', 'cancelled'] as $field) {
                $isStatus = in_array($field, ['editing', 'posted', 'cancelled'], true);
                $old = $isStatus ? (bool) ($before[$field] ?? false) : (string) ($before[$field] ?? '');
                $new = $isStatus ? (bool) ($validated[$field] ?? false) : (string) ($validated[$field] ?? '');
                if ($old !== $new) $changes[$field] = ['before' => $old, 'after' => $new];
            }
            if ($changes && !DB::table('production_entry_changes')->where('production_entry_id', $entry->id)->exists()) {
                // Recover only changes actually captured by old Telegram events; never
                // manufacture historical times for data that was not recorded.
                $oldEvents = \App\Models\TelegramEvent::whereIn('kind', ['production', 'production_team'])
                    ->where('payload->client_id', $client->id)->where('payload->month', $month)
                    ->where('payload->position', $position)->orderByDesc('id')->limit(11)->get()->reverse();
                foreach ($oldEvents as $oldEvent) {
                    $previous = $oldEvent->payload;
                    $oldChanges = array_merge($previous['changes'] ?? [], $previous['row_changes'] ?? []);
                    if (!$oldChanges || empty($previous['changed_at'])) continue;
                    DB::table('production_entry_changes')->insert([
                        'production_entry_id' => $entry->id, 'actor' => $previous['actor'] ?? 'Unknown',
                        'changes' => json_encode($oldChanges, JSON_THROW_ON_ERROR),
                        'created_at' => \Illuminate\Support\Carbon::parse($previous['changed_at'], 'Asia/Baghdad')->timezone(config('app.timezone')),
                    ]);
                }
            }
            if ($changes) DB::table('production_entry_changes')->insert([
                'production_entry_id' => $entry->id, 'actor_id' => $request->user()->id, 'actor' => $request->user()->name,
                'changes' => json_encode($changes, JSON_THROW_ON_ERROR), 'created_at' => now(),
            ]);
            // Notify only when a XAM becomes registered (name and recording date
            // both present). Status changes (edited/posted/canceled) stay silent.
            $wasRegistered = trim((string) ($before['recording_name'] ?? '')) !== '' && !empty($before['recorded_at']);
            $isRegistered = trim((string) $entry->recording_name) !== '' && !empty($entry->recorded_at);
            if (!$wasRegistered && $isRegistered) {
                DB::table('workspace_section_updates')->insert(['section'=>'production', 'actor_id'=>$request->user()->id, 'client_id'=>$client->id, 'created_at'=>now()]);
                $url = '/clients-calendar/production-team/'.$client->id.'?'.http_build_query(['month'=>$month, 'page'=>(int) ceil($position / 20)]).'#production-row-'.$position;
                \App\Jobs\SendNewXamNotification::dispatch($request->user()->id, 'خامێکی نوێ زیاد کرا 🎬', 'سڵاو {name} خامێکی نوێ زیاد کرا'.PHP_EOL.'بۆ '.\App\Support\DailyStaffNotifications::isolate($client->name).' لەلایەن '.\App\Support\DailyStaffNotifications::isolate(\App\Support\DailyStaffNotifications::firstName($request->user()->name)), $url)->delay(now()->addMinute())->afterCommit();
            }
            if ($entry->editing && $entry->posted && !$entry->cancelled && $isRegistered) {
                \App\Services\PostedWorkNotification::send($request->user(), 'production-'.$entry->id, $client->name, '/clients-calendar/production-team/'.$client->id.'?month='.$month.'#production-row-'.$position, true);
            }
            $history = DB::table('production_entry_changes')->where('production_entry_id', $entry->id)->orderByDesc('id')->limit(12)->get()->reverse()->map(fn ($item) => [
                'actor' => $item->actor, 'changes' => json_decode($item->changes, true, flags: JSON_THROW_ON_ERROR),
                'at' => \Illuminate\Support\Carbon::parse($item->created_at, config('app.timezone'))->toIso8601String(),
            ])->values()->all();
            app(\App\Services\TelegramNotifications::class)->record($client, $request->user(), $month, $position, $before, array_merge($validated, ['audit_history' => $history], array_intersect_key($payload, array_flip(['editing_at', 'posted_at', 'cancelled_at', 'xam_changed_at']))));
        });
        return back();
    }

    public function notifyEntry(Request $request, Client $client, int $position)
    {
        abort_unless($client->is_active, 404);
        $data = $request->validate(['month' => 'required|date_format:Y-m', 'version' => 'required|integer|min:1']);
        DB::transaction(function () use ($request, $client, $position, $data) {
            $plan = ProductionPlan::where('client_id', $client->id)->where('month', $data['month'])->lockForUpdate()->firstOrFail();
            abort_if($position < 1 || $position > $plan->rowCount(), 403);
            $entry = $plan->entries()->where('position', $position)->firstOrFail();
            abort_unless($request->user()->isSuperAdmin() || (!$request->user()->isClient() && ($request->user()->hasRole('production-team') || $request->user()->hasRole('manager')) && $entry->updated_by === $request->user()->id), 403);
            if ($entry->version !== $data['version']) throw ValidationException::withMessages(['version' => 'Save your changes before sending a notification.']);
            abort_if(!trim((string) $entry->recording_name), 422, 'Add a content idea before notifying.');
            $changes = DB::table('production_entry_changes')->where('production_entry_id', $entry->id)->orderByDesc('id')->get();
            $fields = ['recording_name' => 'خام', 'recorded_at' => 'بەروار', 'editing' => 'مۆنتاژ کرا', 'posted' => 'بڵاوکرایەوە', 'cancelled' => 'هەڵوەشایەوە'];
            $seen = []; $actions = [];
            $uniqueName = User::where('name', $request->user()->name)->count() === 1;
            foreach ($changes as $change) foreach (json_decode($change->changes, true) ?: [] as $field => $value) {
                if (!isset($fields[$field]) || isset($seen[$field])) continue;
                $seen[$field] = true;
                if (((int) $change->actor_id === $request->user()->id || (!$change->actor_id && $uniqueName && $change->actor === $request->user()->name)) && !empty($value['after'])) $actions[] = $fields[$field];
            }
            if (!$actions) throw ValidationException::withMessages(['notification' => 'No current actions to notify about.']);
            $page = (int) ceil($position / 20);
            $url = '/clients-calendar/production-team/'.$client->id.'?'.http_build_query(['month' => $data['month'], 'page' => $page]).'#production-row-'.$position;
            RoleTaskNotification::send($request->user(), 'نوێکاریی پرۆدەکشن 🎬', 'سڵاو {name}، نوێکاری کرا بۆ '.\App\Support\DailyStaffNotifications::isolate($client->name).' · '.implode('، ', $actions).\App\Support\DailyStaffNotifications::senderLine($request->user()->name), $url);
        });
        return back();
    }

    private function month(Request $request): string
    {
        $request->validate(['month' => 'sometimes|required|date_format:Y-m']);
        return $request->input('month', now()->format('Y-m'));
    }
}
