<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->is_active, 403);
        return Inertia::render('ActivityLogs/Index', [
            'users' => User::query()->when(!($request->user()->isSuperAdmin() || $request->user()->hasRole('manager')), fn ($q) => $q->whereKey($request->user()->id))->orderBy('name')->get(['id', 'name']),
            'categories' => ['authentication', 'production', 'clients', 'users', 'roles', 'tasks', 'profile', 'settings', 'notifications', 'spaces', 'briefs', 'other'],
            'filters' => $this->filters($request),
            'logs' => $this->pageOfLogs($request),
        ]);
    }

    public function feed(Request $request)
    {
        abort_unless($request->user()->is_active, 403);
        $request->validate([
            'from' => 'nullable|date_format:Y-m-d\\TH:i', 'to' => 'nullable|date_format:Y-m-d\\TH:i|after_or_equal:from',
            'user_id' => 'nullable|integer', 'category' => 'nullable|string|max:60',
            'search' => 'nullable|string|max:100', 'before_id' => 'nullable|integer|min:1',
        ]);
        return response()->json(['logs' => $this->pageOfLogs($request), 'retainedAfter' => now()->subMonthsNoOverflow(2)->toISOString()]);
    }

    public function file(Request $request, ActivityLog $log, string $file)
    {
        abort_unless($request->user()->is_active && ($request->user()->isSuperAdmin() || $request->user()->hasRole('manager') || $log->user_id === $request->user()->id), 403);
        abort_if($log->created_at->lt(now()->subMonthsNoOverflow(2)), 404);
        $attachment = collect($log->metadata['files'] ?? [])->firstWhere('id', $file);
        abort_unless($attachment && preg_match('~^activity-archive/\d{4}-\d{2}-\d{2}/[a-f0-9]{64}$~', $attachment['path']), 404);
        abort_unless(\Illuminate\Support\Facades\Storage::disk('local')->exists($attachment['path']), 404);
        $disk = \Illuminate\Support\Facades\Storage::disk('local');
        if ($request->boolean('preview') && in_array($disk->mimeType($attachment['path']), ['image/png', 'image/jpeg', 'image/webp', 'image/gif'], true)) {
            return response()->file($disk->path($attachment['path']), ['Content-Type' => $disk->mimeType($attachment['path']),
                'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store', 'Content-Security-Policy' => "default-src 'none'; sandbox"]);
        }
        return \Illuminate\Support\Facades\Storage::disk('local')->download($attachment['path'], $attachment['name'], ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }

    private function filters(Request $request): array
    {
        return array_merge($request->only(['user_id', 'category', 'search']), [
            'from' => $request->filled('from') ? $request->input('from') : $this->defaultFrom(),
            'to' => $request->filled('to') ? $request->input('to') : $this->defaultTo(),
        ]);
    }

    private function query(Request $request)
    {
        $request->validate([
            'from' => 'nullable|date_format:Y-m-d\\TH:i', 'to' => 'nullable|date_format:Y-m-d\\TH:i|after_or_equal:from',
            'user_id' => 'nullable|integer', 'category' => 'nullable|string|max:60',
            'search' => 'nullable|string|max:100', 'before_id' => 'nullable|integer|min:1',
        ]);

        $from = Carbon::createFromFormat('Y-m-d\\TH:i', $request->filled('from') ? $request->input('from') : $this->defaultFrom(), 'Asia/Baghdad');
        $toExclusive = Carbon::createFromFormat('Y-m-d\\TH:i', $request->filled('to') ? $request->input('to') : $this->defaultTo(), 'Asia/Baghdad')->addMinute();

        return ActivityLog::query()
            ->where('created_at', '>=', now()->subMonthsNoOverflow(2))
            ->where('description', 'not like', '%activity/heartbeat%')
            ->where('description', 'not like', '%notifications/push/status%')
            ->when(!($request->user()->isSuperAdmin() || $request->user()->hasRole('manager')), fn ($q) => $q->where('user_id', $request->user()->id))->when($request->filled('before_id'), function ($q) use ($request) {
                $cursor = ActivityLog::find($request->integer('before_id'));
                if (!$cursor) return $q->whereRaw('1 = 0');
                return $q->where(fn ($older) => $older->where('created_at', '<', $cursor->created_at)
                    ->orWhere(fn ($same) => $same->where('created_at', $cursor->created_at)->where('id', '<', $cursor->id)));
            })
            ->where('created_at', '>=', $from)->where('created_at', '<', $toExclusive)
            ->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('category'), fn ($q) => $q->where('category', $request->input('category')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.$request->input('search').'%';
                $q->where(fn ($sub) => $sub->where('description', 'like', $term)->orWhere('action', 'like', $term)
                    ->orWhere('user_name', 'like', $term)->orWhere('ip_address', 'like', $term)->orWhere('route_name', 'like', $term)->orWhere('metadata', 'like', $term));
            })->orderByDesc('created_at')->orderByDesc('id');
    }

    private function pageOfLogs(Request $request): array
    {
        $items = $this->query($request)->limit(101)->get();
        $avatars = User::query()->whereIn('id', $items->pluck('user_id')->filter()->unique())->get(['id', 'avatar'])->keyBy('id');
        $clientIds = $items->map(fn ($log) => $log->metadata['client_id'] ?? $log->metadata['parameters']['client'] ?? null)->filter()->unique();
        $clients = \App\Models\Client::whereIn('id', $clientIds)->get()->keyBy('id');
        $items->each(function ($log) use ($avatars, $clients) {
            $log->setAttribute('user_avatar', $avatars->get($log->user_id)?->avatar_url);
            $metadata = $log->metadata ?? [];
            $client = $clients->get($metadata['client_id'] ?? $metadata['parameters']['client'] ?? null);
            if (empty($metadata['context']['client']) && $client) {
                $metadata['context']['client'] = ['id' => $client->id, 'name' => $metadata['client_name'] ?? $client->name, 'logo_url' => $client->main_logo_url];
                $log->metadata = $metadata;
            }
        });
        return ['items' => $items->take(100)->values(), 'hasMore' => $items->count() > 100];
    }

    private function defaultFrom(): string
    {
        return now('Asia/Baghdad')->subMonthsNoOverflow(2)->format('Y-m-d\\TH:i');
    }

    private function defaultTo(): string
    {
        return now('Asia/Baghdad')->endOfDay()->format('Y-m-d\\TH:i');
    }
}
