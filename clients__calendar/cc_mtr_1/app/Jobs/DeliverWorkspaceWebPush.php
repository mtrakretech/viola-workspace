<?php

namespace App\Jobs;

use App\Services\WorkspaceWebPush;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DeliverWorkspaceWebPush implements ShouldQueue
{
    use Queueable;

    public int $tries = 4;
    public int $timeout = 25;

    public function __construct(public int $deviceId, public int $userId, public ?int $announcementId = null)
    {
        $device = DB::table('workspace_push_subscriptions')->where('id',$deviceId)->where('user_id',$userId)->first(['subscription']);
        try { $platform = $device ? WorkspaceWebPush::platform($device) : 'web'; }
        catch (\Throwable) { $platform = 'web'; }
        $this->onConnection('workspace-push')->onQueue('workspace-push-'.$platform);
    }

    public function backoff(): array
    {
        return [30, 120, 600];
    }

    public function handle(WorkspaceWebPush $push): void
    {
        $device = DB::table('workspace_push_subscriptions as devices')
            ->join('users', 'users.id', '=', 'devices.user_id')
            ->where('devices.id', $this->deviceId)->where('devices.user_id', $this->userId)
            ->where('users.is_active', true)->first(['devices.*', 'users.name as recipient_name']);
        if (!$device) {
            return;
        }

        $payload = ['title' => 'تاقیکردنەوەی ئاگادارکردنەوە 🔔', 'body' => 'سڵاو '.\App\Support\DailyStaffNotifications::firstName($device->recipient_name).'، ئاگادارکردنەوە لەسەر ئەم ئامێرە کار دەکات.'];
        if ($this->announcementId !== null) {
            $announcement = DB::table('workspace_announcement_recipients as recipients')
                ->join('workspace_announcements as notices', 'notices.id', '=', 'recipients.announcement_id')
                ->where('recipients.user_id', $this->userId)->where('notices.id', $this->announcementId)
                ->first(['notices.title', 'notices.body', 'notices.action_url', 'notices.sound', 'notices.audience']);
            if ($announcement && $announcement->audience === 'task-update' && now('Asia/Baghdad')->isFriday()) return;
            if (!$announcement) {
                return;
            }
            $payload = ['id' => $this->announcementId, 'title' => $announcement->title, 'body' => Str::limit(\App\Support\DailyStaffNotifications::personalized($announcement->body, $device->recipient_name), 280), 'url' => $announcement->action_url, 'silent' => $announcement->sound === 'silent'];
        }

        $started = microtime(true);
        $record = function(string $status, ?int $code = null) use ($device, $started) {
            DB::table('workspace_push_deliveries')->insert(['device_id'=>$device->id,'announcement_id'=>$this->announcementId,'platform'=>WorkspaceWebPush::platform($device),'status'=>$status,'http_status'=>$code,'duration_ms'=>(int)round((microtime(true)-$started)*1000),'created_at'=>now()]);
        };
        try {
            $report = $push->send($device, $payload);
        } catch (\Throwable) {
            $record('network-error');
            throw new \RuntimeException('Workspace Web Push could not send.');
        }
        $record($report->isSuccess() ? 'accepted' : 'rejected', $report->getResponse()?->getStatusCode());
        if ($report->isSuccess()) {
            return;
        }
        if ($report->isSubscriptionExpired()) {
            DB::table('workspace_push_subscriptions')->where('id', $device->id)
                ->where('subscription', $device->subscription)->delete();
            return;
        }

        $status = $report->getResponse()?->getStatusCode();
        $error = new \RuntimeException('Workspace Web Push was rejected ('.($status ?? 'network error').').');
        if ($status !== null && $status < 500 && !in_array($status, [408, 429], true)) {
            $this->fail($error);
            return;
        }
        throw $error;
    }
}
