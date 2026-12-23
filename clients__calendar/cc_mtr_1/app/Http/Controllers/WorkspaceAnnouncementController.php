<?php

namespace App\Http\Controllers;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;

class WorkspaceAnnouncementController extends Controller
{
    public function reminderSettings(Request $request)
    {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
        if ($request->isMethod('post')) {
            $data = $request->validate([
                'title' => ['required', 'string', 'max:120'],
                'message' => ['required', 'string', 'max:1000'],
                'sound' => ['required', 'in:chime,bell,ping,silent'],
                'push' => ['required', 'boolean'],
            ]);
            foreach ($data as $key => $value) {
                \App\Models\Setting::set('reminder_notification_'.$key, $key === 'push' ? ($value ? '1' : '0') : trim($value));
            }
        }
        return response()->json([
            'title' => str_starts_with(\App\Models\Setting::get('reminder_notification_title', 'Calendar reminder'), 'Calendar reminder') ? 'بیرخستنەوە 🔔' : \App\Models\Setting::get('reminder_notification_title'),
            'message' => \App\Models\Setting::get('reminder_notification_message', '{client} · {note}'),
            'sound' => \App\Models\Setting::get('reminder_notification_sound', 'chime'),
            'push' => \App\Models\Setting::get('reminder_notification_push', '1') === '1',
        ])->header('Cache-Control', 'no-store');
    }

    public function campaigns(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $data = $request->validate(['before'=>['sometimes','integer','min:1'],'id'=>['sometimes','integer','min:1']]);
        if (isset($data['id'])) {
            $notice=DB::table('workspace_announcements')->where('id',$data['id'])->where('audience','!=',\App\Support\StoryNotice::AUDIENCE)->first();
            abort_unless($notice,404);
            $recipients=DB::table('workspace_announcement_recipients as r')->join('users as u','u.id','=','r.user_id')->where('r.announcement_id',$notice->id)->get(['u.id','u.name','r.read_at']);
            $deliveries=DB::table('workspace_push_deliveries')->where('announcement_id',$notice->id)->selectRaw('platform,status,COUNT(*) as total')->groupBy('platform','status')->get();
            return response()->json(['recipients'=>$recipients->map(fn($r)=>['id'=>$r->id,'name'=>$r->name,'readAt'=>$r->read_at,'message'=>\App\Support\DailyStaffNotifications::personalized($notice->body,$r->name)]),'deliveries'=>$deliveries])->header('Cache-Control','no-store');
        }
        // Who liked or answered whose story stays between those two people.
        $items = DB::table('workspace_announcements')->where('audience','!=',\App\Support\StoryNotice::AUDIENCE)->when(isset($data['before']),fn($q)=>$q->where('id','<',$data['before']))->orderByDesc('id')->limit(101)
            ->get(['id', 'title', 'body', 'audience', 'sound', 'recipient_count', 'created_at'])
            ->map(fn ($item) => $this->formatDates($item));
        $more=$items->count()>100;$items=$items->take(100)->values();
        return response()->json(['items' => $items,'nextBefore'=>$more?$items->last()->id:null])->header('Cache-Control', 'no-store');
    }

    public function index(Request $request)
    {
        abort_unless($request->user()->is_active, 403);
        // Match delivered reminders using their configured title template, including placeholders.
        $template = \App\Models\Setting::get('reminder_notification_title', 'Calendar reminder');
        $pattern = '~^'.implode('.*', array_map(fn ($part) => preg_quote($part, '~'), preg_split('/\{[^}]+\}/', $template))).'$~u';
        $recipients = DB::table('workspace_announcement_recipients as recipients')->where('recipients.user_id', $request->user()->id);
        $items = (clone $recipients)
            ->join('workspace_announcements as announcements', 'announcements.id', '=', 'recipients.announcement_id')
            ->orderByDesc('announcements.id')
            ->limit(1000)
            ->get(['announcements.id', 'announcements.title', 'announcements.body', 'announcements.sound', 'announcements.client_logo_url', 'announcements.action_url', 'announcements.created_at', 'recipients.read_at'])
            ->map(function ($item) use ($pattern, $request) {
                $item->body = \App\Support\DailyStaffNotifications::personalized($item->body, $request->user()->name);
                $item->is_reminder = str_contains($item->action_url ?? '', '#reminder-') || str_starts_with($item->title, 'بیرخستنەوە') || preg_match($pattern, $item->title) === 1
                    || str_starts_with($item->title, 'Calendar reminder');
                return $this->formatDates($item);
            });
        $inbox = ['items' => $items, 'unreadCount' => $recipients->whereNull('read_at')->count()];
        // Polling clients echo the last version back and skip the full list when nothing changed.
        $version = md5(json_encode($inbox));
        if ($request->query('version') === $version) {
            return response()->json(['unchanged' => true])->header('Cache-Control', 'no-store');
        }
        return response()->json($inbox + ['version' => $version])->header('Cache-Control', 'no-store');
    }

    public function markRead(Request $request)
    {
        $data = $request->validate(['id' => ['required', 'integer', 'min:1']]);
        DB::table('workspace_announcement_recipients')
            ->where('announcement_id', $data['id'])->where('user_id', $request->user()->id)
            ->whereNull('read_at')->update(['read_at' => now(), 'updated_at' => now()]);
        return response()->json(['ok' => true]);
    }

    public function markAllRead(Request $request)
    {
        DB::table('workspace_announcement_recipients')->where('user_id', $request->user()->id)
            ->whereNull('read_at')->update(['read_at' => now(), 'updated_at' => now()]);
        return response()->json(['ok' => true]);
    }

    public function send(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'message' => ['required', 'string', 'max:2000'],
            'audience' => ['required', 'in:everyone,employees,clients'],
            'sound' => ['sometimes', 'required', 'in:chime,bell,ping,silent'],
            'requestId' => ['required', 'uuid'],
        ]);

        $query = User::query()->where('is_active', true);
        if ($data['audience'] === 'clients') {
            $query->whereHas('roles', fn ($roles) => $roles->where('slug', 'client'));
        } elseif ($data['audience'] === 'employees') {
            $query->whereDoesntHave('roles', fn ($roles) => $roles->where('slug', 'client'));
        }

        $result = DB::transaction(function () use ($request, $data, $query) {
            $userId = $request->user()->id;
            // Serialize retries from the same sender and keep the inbox and queued pushes atomic.
            DB::table('users')->where('id', $userId)->lockForUpdate()->first(['id']);
            $existing = DB::table('workspace_announcements')->where('created_by', $userId)->where('request_id', $data['requestId'])->first();
            if ($existing) {
                return ['id' => $existing->id, 'recipientCount' => $existing->recipient_count];
            }

            $recipients = $query->pluck('id');
            abort_if($recipients->isEmpty(), 422, 'There are no active users in this audience.');
            $id = DB::table('workspace_announcements')->insertGetId([
                'created_by' => $userId,
                'request_id' => $data['requestId'],
                'title' => trim($data['title']),
                'body' => trim($data['message']),
                'audience' => $data['audience'],
                'sound' => $data['sound'] ?? 'silent',
                'recipient_count' => $recipients->count(),
                'created_at' => now(), 'updated_at' => now(),
            ]);
            $now = now();
            foreach ($recipients->chunk(500) as $chunk) {
                DB::table('workspace_announcement_recipients')->insert($chunk->map(fn ($userId) => [
                    'announcement_id' => $id, 'user_id' => $userId, 'delivered_at' => $now,
                    'created_at' => $now, 'updated_at' => $now,
                ])->all());
            }
            $deviceCount = 0;
            if (DB::table('workspace_push_keys')->where('id', 1)->exists()) {
                DB::table('workspace_push_subscriptions as devices')
                    ->join('workspace_announcement_recipients as recipients', 'recipients.user_id', '=', 'devices.user_id')
                    ->where('recipients.announcement_id', $id)
                    ->select(['devices.id', 'devices.user_id'])
                    ->chunkById(500, function ($devices) use ($id, &$deviceCount) {
                        foreach ($devices as $device) {
                            Bus::dispatch(new DeliverWorkspaceWebPush($device->id, $device->user_id, $id));
                            $deviceCount++;
                        }
                    }, 'devices.id', 'id');
            }
            return ['id' => $id, 'recipientCount' => $recipients->count(), 'queuedDevices' => $deviceCount];
        });

        return response()->json(['ok' => true] + $result);
    }

    private function formatDates(object $item): object
    {
        $item->created_at = Carbon::parse($item->created_at)->toIso8601String();
        if (isset($item->read_at)) {
            $item->read_at = Carbon::parse($item->read_at)->toIso8601String();
        }
        return $item;
    }
}
