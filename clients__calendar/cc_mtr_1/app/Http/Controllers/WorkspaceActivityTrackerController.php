<?php

namespace App\Http\Controllers;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WorkspaceActivityTrackerController extends Controller
{
    private const TIMEZONE = 'Asia/Baghdad';
    private const MAX_HEARTBEAT_GAP_SECONDS = 75;

    public function heartbeat(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        $data = $request->validate(['active' => ['required', 'boolean'], 'flush' => ['sometimes', 'boolean'], 'source' => ['required', 'uuid']]);
        $now = CarbonImmutable::now(self::TIMEZONE);

        DB::transaction(function () use ($user, $data, $now) {
            // Serialize all tabs/devices for this user, preventing duplicate time from parallel heartbeats.
            DB::table('users')->where('id', $user->id)->lockForUpdate()->first();
            $presence = DB::table('workspace_activity_presence')->where('user_id', $user->id)->lockForUpdate()->first();
            $source = DB::table('workspace_activity_sources')->where('user_id', $user->id)->where('source_key', $data['source'])->lockForUpdate()->first();
            if (!$source) {
                DB::table('workspace_activity_sources')->insert([
                    'user_id' => $user->id, 'source_key' => $data['source'], 'last_seen_at' => $data['active'] ? $now : null,
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            }
            if (!$presence) {
                DB::table('workspace_activity_presence')->insert([
                    'user_id' => $user->id, 'last_seen_at' => $data['active'] ? $now : null,
                    'created_at' => $now, 'updated_at' => $now,
                ]);
                return;
            }

            if ($data['active'] && $presence->last_seen_at) {
                $previous = CarbonImmutable::parse($presence->last_seen_at, self::TIMEZONE);
                $elapsed = $previous->diffInSeconds($now);
                if ($elapsed > 0 && $elapsed <= self::MAX_HEARTBEAT_GAP_SECONDS) $this->addActiveSeconds($user->id, $previous, $now);
            }

            DB::table('workspace_activity_sources')->where('user_id', $user->id)->where('source_key', $data['source'])->update([
                'last_seen_at' => $data['active'] ? $now : null, 'updated_at' => $now,
            ]);
            if ($data['active']) {
                DB::table('workspace_activity_presence')->where('user_id', $user->id)->update(['last_seen_at' => $now, 'updated_at' => $now]);
                return;
            }

            $anotherSourceIsActive = DB::table('workspace_activity_sources')->where('user_id', $user->id)
                ->where('source_key', '!=', $data['source'])
                ->where('last_seen_at', '>=', $now->copy()->subSeconds(self::MAX_HEARTBEAT_GAP_SECONDS))->exists();
            if (!$anotherSourceIsActive) {
                if (($data['flush'] ?? false) && $presence->last_seen_at) {
                    $previous = CarbonImmutable::parse($presence->last_seen_at, self::TIMEZONE);
                    $elapsed = $previous->diffInSeconds($now);
                    if ($elapsed > 0 && $elapsed <= self::MAX_HEARTBEAT_GAP_SECONDS) $this->addActiveSeconds($user->id, $previous, $now);
                }
                DB::table('workspace_activity_presence')->where('user_id', $user->id)->update(['last_seen_at' => null, 'updated_at' => $now]);
            }

            DB::table('workspace_activity_sources')->where('user_id', $user->id)->where('updated_at', '<', $now->copy()->subDays(7))->delete();
        });

        return response()->json(['ok' => true])->header('Cache-Control', 'no-store');
    }

    public function snapshot(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active, 403);

        $today = CarbonImmutable::now(self::TIMEZONE)->startOfDay();
        $weekStart = $today->startOfWeek(CarbonImmutable::MONDAY);
        $monthStart = $today->startOfMonth();
        $historyStart = $weekStart->lt($monthStart) ? $weekStart : $monthStart;
        $members = \App\Models\User::query()->where('is_active', true)
            ->when(!($user->isSuperAdmin() || $user->hasRole('manager')), fn ($query) => $query->whereKey($user->id))
            ->with('roles:id,name,slug')
            ->orderBy('name')->get(['id', 'name', 'avatar']);

        $daily = DB::table('workspace_activity_daily')
            ->whereBetween('activity_date', [$historyStart->toDateString(), $today->toDateString()])
            ->whereIn('user_id', $members->pluck('id'))
            ->get(['user_id', 'activity_date', 'active_seconds']);
        $presence = DB::table('workspace_activity_presence')->whereIn('user_id', $members->pluck('id'))
            ->pluck('last_seen_at', 'user_id');

        $items = $members->map(function ($member) use ($daily, $presence, $today, $weekStart, $monthStart) {
            $records = $daily->where('user_id', $member->id);
            $seen = $presence->get($member->id);
            $lastSeen = $seen ? CarbonImmutable::parse($seen, self::TIMEZONE) : null;
            return [
                'id' => $member->id,
                'name' => $member->name,
                'avatar' => $member->avatar_url,
                'role' => $member->roles->pluck('name')->first() ?? 'Workspace member',
                'daySeconds' => (int) $records->where('activity_date', $today->toDateString())->sum('active_seconds'),
                'weekSeconds' => (int) $records->filter(fn ($record) => $record->activity_date >= $weekStart->toDateString())->sum('active_seconds'),
                'monthSeconds' => (int) $records->filter(fn ($record) => $record->activity_date >= $monthStart->toDateString())->sum('active_seconds'),
                'online' => $lastSeen !== null && $lastSeen->greaterThanOrEqualTo(now(self::TIMEZONE)->subSeconds(self::MAX_HEARTBEAT_GAP_SECONDS)),
                'lastActiveAt' => $lastSeen?->toIso8601String(),
            ];
        })->values();

        return response()->json([
            'timezone' => self::TIMEZONE,
            'today' => $today->toDateString(),
            'weekStart' => $weekStart->toDateString(),
            'monthStart' => $monthStart->toDateString(),
            'refreshedAt' => now(self::TIMEZONE)->toIso8601String(),
            'items' => $items,
        ])->header('Cache-Control', 'private, no-store');
    }

    private function addActiveSeconds(int $userId, CarbonImmutable $start, CarbonImmutable $end): void
    {
        $cursor = $start;
        while ($cursor->lt($end)) {
            $nextDay = $cursor->startOfDay()->addDay();
            $until = $nextDay->lt($end) ? $nextDay : $end;
            $seconds = (int) $cursor->diffInSeconds($until);
            if ($seconds > 0) {
                $day = $cursor->toDateString();
                $existing = DB::table('workspace_activity_daily')->where('user_id', $userId)->where('activity_date', $day)->first();
                if ($existing) DB::table('workspace_activity_daily')->where('id', $existing->id)->increment('active_seconds', $seconds, ['updated_at' => $end]);
                else DB::table('workspace_activity_daily')->insert(['user_id' => $userId, 'activity_date' => $day, 'active_seconds' => $seconds, 'created_at' => $end, 'updated_at' => $end]);
            }
            $cursor = $until;
        }
    }
}
