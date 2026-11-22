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
        $this->onConnection('workspace-push')->onQueue('workspace-push');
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
            ->where('users.is_active', true)->first(['devices.*']);
        if (!$device) {
            return;
        }

        $payload = ['title' => 'Viola Workspace test alert', 'body' => 'Device alerts are working on this device.'];
        if ($this->announcementId !== null) {
            $announcement = DB::table('workspace_announcement_recipients as recipients')
                ->join('workspace_announcements as notices', 'notices.id', '=', 'recipients.announcement_id')
                ->where('recipients.user_id', $this->userId)->where('notices.id', $this->announcementId)
                ->first(['notices.title', 'notices.body', 'notices.action_url', 'notices.sound']);
            if (!$announcement) {
                return;
            }
            $payload = ['id' => $this->announcementId, 'title' => $announcement->title, 'body' => Str::limit($announcement->body, 280), 'url' => $announcement->action_url, 'silent' => $announcement->sound === 'silent'];
        }

        try {
            $report = $push->send($device, $payload);
        } catch (\Throwable) {
            throw new \RuntimeException('Workspace Web Push could not send.');
        }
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
