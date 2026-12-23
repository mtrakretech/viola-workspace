<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Http, Cache, DB};
use Illuminate\Http\Client\ConnectionException;

class MetaAdsController extends Controller
{
    public static function fetch(string $path, array $query = [], ?array $settings = null, int $timeout = 8, int $attempts = 2): array
    {
        $settings ??= MetaAdsSettingsController::settings();
        for ($attempt = 0; $attempt < $attempts; $attempt++) {
            try {
                $http = Http::acceptJson()->connectTimeout(3)->timeout($timeout)->withoutRedirecting();
                if ($path !== '/api/health') $http = $http->withHeaders(['x-api-key' => $settings['api_key']]);
                $response = $http->get($settings['base_url'].$path, $query);
                if ($response->serverError() && $attempt + 1 < $attempts) { usleep(200000); continue; }
                $message = match ($response->status()) {
                    401 => 'API key is wrong. Check Meta Ads API Settings.',
                    424 => 'Data not available yet',
                    default => $response->json('error') ?? 'Meta Ads API request failed ('.$response->status().').',
                };
                abort_unless($response->successful(), 502, is_string($message) ? $message : json_encode($message));
                $data = $response->json();
                abort_unless(is_array($data), 502, 'Meta Ads API returned invalid JSON.');
                return $data;
            } catch (ConnectionException $error) {
                if ($attempt + 1 < $attempts) { usleep(200000); continue; }
                abort(502, 'Meta Ads API network request failed or timed out.');
            }
        }
        abort(502, 'Meta Ads API request failed.');
    }

    private function authorizeUser(Request $request, bool $admin = false): void
    {
        abort_unless($request->user()?->is_active, 403);
        if ($admin) abort_unless($request->user()->isSuperAdmin(), 403);
    }

    public function test(Request $request)
    {
        $this->authorizeUser($request, true);
        $results = [];
        foreach (['health', 'accounts', 'pages'] as $step) {
            try {
                $data = self::fetch('/api/'.$step);
                $passed = match ($step) {
                    'health' => ($data['ok'] ?? false) === true,
                    'accounts' => ($data['count'] ?? 0) >= 1,
                    default => isset($data['pages']) && is_array($data['pages']),
                };
                $results[] = ['step' => $step, 'passed' => $passed, 'version' => $data['version'] ?? null, 'last_run' => $data['background_refresh']['last_run'] ?? null, 'count' => $data['count'] ?? null];
            } catch (\Symfony\Component\HttpKernel\Exception\HttpException $error) {
                $results[] = ['step' => $step, 'passed' => false, 'error' => $error->getMessage()];
            }
        }
        return response()->json(['connected' => collect($results)->every(fn ($result) => $result['passed']), 'results' => $results]);
    }

    public function pages(Request $request)
    {
        $this->authorizeUser($request, true);
        return response()->json(self::fetch('/api/pages'));
    }

    public function clients(Request $request)
    {
        $this->authorizeUser($request, true);
        $users = \App\Models\User::with('client')->whereHas('roles', fn ($query) => $query->where('slug', 'client'))
            ->orderBy('name')->get(['id', 'name', 'email', 'is_active', 'client_id', 'avatar'])
            ->map(fn ($user) => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'is_active' => $user->is_active, 'client_name' => $user->client?->name, 'logo_url' => $user->client?->main_logo_url, 'avatar_url' => $user->avatar_url]);
        return response()->json(['users' => $users])->header('Cache-Control', 'no-store');
    }

    public function assignments(Request $request, \App\Models\User $user)
    {
        $this->authorizeUser($request, true);
        return response()->json(['pages' => self::fetch('/api/pages')['pages'], 'selected' => DB::table('meta_ads_user_pages')->where('user_id', $user->id)->pluck('page_id')]);
    }

    public function saveAssignments(Request $request, \App\Models\User $user)
    {
        $this->authorizeUser($request, true);
        $data = $request->validate(['page_ids' => 'present|array|max:100', 'page_ids.*' => 'required|string|distinct|max:100']);
        $pages = collect(self::fetch('/api/pages')['pages'])->keyBy('page_id');
        foreach ($data['page_ids'] as $id) abort_unless($pages->has($id) && $id !== '', 422, 'Unknown Page.');
        DB::transaction(function () use ($user, $data, $pages) {
            \App\Models\User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            DB::table('meta_ads_user_pages')->where('user_id', $user->id)->delete();
            foreach ($data['page_ids'] as $id) DB::table('meta_ads_user_pages')->insert(['user_id' => $user->id, 'page_id' => $id, 'instagram_id' => $pages[$id]['instagram_id'] ?? null]);
        });
        return response()->json(['ok' => true]);
    }

    public function report(Request $request)
    {
        $request->validate(['campaign_id' => 'required|string|regex:/^[0-9]+$/|max:100']);
        $data = $this->campaigns($request)->getData(true);
        $campaign = collect($data['campaigns'])->firstWhere('id', $request->input('campaign_id'));
        abort_unless($campaign, 404, 'Campaign not available for your Pages and date range.');
        $key = 'meta-report:'.hash('sha256', json_encode([MetaAdsSettingsController::settings(), $campaign['id'], $request->only(['since', 'until'])]));
        $query = ['from' => $request->input('since'), 'to' => $request->input('until'), 'campaign_id' => $campaign['id'], 'limit' => 1000, 'include_daily' => 1];
        if ($request->input('fresh') === '1') {
            $snapshot = self::fetch('/api/snapshot', $query);
            Cache::put($key, $snapshot, 600);
        } else {
            $snapshot = Cache::remember($key, 600, fn () => self::fetch('/api/snapshot', $query));
        }
        $saved = collect($snapshot['campaigns'] ?? [])->firstWhere('id', $campaign['id']);
        return response()->json(['campaign' => $campaign, 'daily' => $saved['daily'] ?? [], 'fetched_at' => $data['fetched_at'], 'stale' => $data['stale'], 'since' => $data['since'], 'until' => $data['until']])->header('Cache-Control', 'no-store');
    }

    public function campaigns(Request $request)
    {
        $this->authorizeUser($request);
        abort_unless($request->user()->isSuperAdmin() || $request->user()->isClient() || $request->user()->hasRole('manager') || $request->user()->hasRole('viola-staff'), 403);
        $query = $request->validate([
            'campaign_id' => 'nullable|string|regex:/^[0-9]+$/|max:100',
            'status' => 'nullable|in:running,error,in_review,not_delivering,paused,finished',
            'since' => 'required|date_format:Y-m-d', 'until' => 'required|date_format:Y-m-d|after_or_equal:since',
            'sort' => 'nullable|in:spend,name,start,end,results,cost_per_result,impressions',
            'order' => 'nullable|in:asc,desc', 'fresh' => 'nullable|in:1',
        ]);
        $query['entities'] = 0;
        $query['limit'] = 1000;
        $user = $request->user();
        $ids = DB::table('meta_ads_user_pages')->where('user_id', $user->id)->pluck('page_id')->all();
        if ($user->isClient() || (!$user->isSuperAdmin() && !$user->hasRole('manager') && !$user->hasRole('viola-staff'))) {
            abort_if(empty($ids), 403, 'No Pages assigned. Ask an administrator to assign your Meta Ads Pages.');
            $query['page_id'] = implode(',', $ids);
        }
        $settings = MetaAdsSettingsController::settings();
        $manualRefresh = isset($query['fresh']);
        unset($query['fresh']);
        $key = 'meta-ads:'.hash('sha256', json_encode([$user->id, $query, $ids, $settings]));
        if ($manualRefresh) {
            $data = self::fetch('/api/campaigns', $query + ['fresh' => 1]);
            Cache::put($key, $data, 600);
        } else {
            $data = Cache::remember($key, 600, fn () => self::fetch('/api/campaigns', $query));
        }
        if ($user->isClient() || (!$user->isSuperAdmin() && !$user->hasRole('manager') && !$user->hasRole('viola-staff'))) {
            foreach ($data['campaigns'] ?? [] as $campaign) {
                abort_unless(in_array((string) ($campaign['page_id'] ?? ''), array_map('strval', $ids), true), 502, 'Meta Ads API returned a campaign outside your assigned Pages.');
            }
        }
        if (collect($data['campaigns'] ?? [])->contains(fn ($campaign) => empty($campaign['budget']))) {
            try {
                $budgetKey = 'meta-budget:'.hash('sha256', json_encode($settings));
                $saved = Cache::remember($budgetKey, 600, fn () => self::fetch('/api/snapshot', ['limit' => 1000, 'include_daily' => 0], null, 3, 1));
                $budgets = collect($saved['campaigns'] ?? [])->keyBy('id');
                foreach ($data['campaigns'] as &$campaign) {
                    $savedCampaign = $budgets[$campaign['id'] ?? ''] ?? null;
                    $budget = $savedCampaign['budget'] ?? null;
                    if (empty($campaign['budget']) && is_array($budget) && in_array($budget['type'] ?? null, ['daily', 'lifetime'], true) && is_numeric($budget['amount'] ?? null) && (float) $budget['amount'] >= 0 && is_numeric($budget['planned_total'] ?? null) && (float) $budget['planned_total'] >= 0 && (!isset($savedCampaign['page_id']) || (string) $savedCampaign['page_id'] === (string) ($campaign['page_id'] ?? ''))) {
                        $campaign['budget'] = array_merge($budget, ['source' => 'saved_snapshot', 'fetched_at' => $saved['fetched_at'] ?? null]);
                    }
                }
                unset($campaign);
            } catch (\Symfony\Component\HttpKernel\Exception\HttpException $error) {
                // Optional saved budgets must not hide otherwise available live metrics.
            }
        }
        if (!empty($data['campaigns'])) $data['campaigns'] = \App\Support\SponsorClients::attach($data['campaigns'], $user);
        return response()->json($data)->header('Cache-Control', 'no-store');
    }
}
