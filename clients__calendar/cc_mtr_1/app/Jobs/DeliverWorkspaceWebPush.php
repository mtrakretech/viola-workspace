<?php

namespace App\Jobs;

use App\Services\WorkspaceWebPush;
use App\Support\PushDevices;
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

        $payload = $this->payload($device);
        if ($payload === null) return;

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
        if ($report->isSubscriptionExpired() || self::neverWorked($device, $report->getReason())) {
            DB::table('workspace_push_subscriptions')->where('id', $device->id)
                ->where('subscription', $device->subscription)->delete();
            return;
        }

        $status = $report->getResponse()?->getStatusCode();
        // Apple answers with one word. Other services answer with a sentence that holds the address of the device.
        $why = preg_match('/^[A-Za-z]{1,40}$/D', $report->getReason()) ? ' '.$report->getReason() : '';
        $error = new \RuntimeException('Workspace Web Push was rejected ('.($status ?? 'network error').$why.').');
        if ($status !== null && $status < 500 && !in_array($status, [408, 429], true)) {
            $this->fail($error);
            return;
        }
        throw $error;
    }

    /**
     * The app in a simulator, or built for testing, registers an address that the live Apple service refuses for ever.
     * An address that took an alert before stays: then the trouble may be ours, and no phone may be lost by it.
     */
    private static function neverWorked(object $device, string $reason): bool
    {
        return in_array($reason, ['BadDeviceToken', 'DeviceTokenNotForTopic'], true)
            && !DB::table('workspace_push_deliveries')->where('device_id', $device->id)->where('status', 'accepted')->exists();
    }

    /** What the device shows, or nothing when it should stay quiet. @return array<string, mixed>|null */
    protected function payload(object $device): ?array
    {
        $payload = ['title' => 'تاقیکردنەوەی ئاگادارکردنەوە 🔔', 'body' => 'سڵاو '.\App\Support\DailyStaffNotifications::firstName($device->recipient_name).'، ئاگادارکردنەوە لەسەر ئەم ئامێرە کار دەکات.'];
        if ($this->announcementId !== null) {
            $announcement = DB::table('workspace_announcement_recipients as recipients')
                ->join('workspace_announcements as notices', 'notices.id', '=', 'recipients.announcement_id')
                ->where('recipients.user_id', $this->userId)->where('notices.id', $this->announcementId)
                ->first(['notices.id', 'notices.created_by', 'notices.created_at', 'notices.title', 'notices.body', 'notices.action_url', 'notices.sound', 'notices.audience']);
            if ($announcement && $announcement->audience === 'task-update' && now('Asia/Baghdad')->isFriday()) return null;
            if (!$announcement) {
                return null;
            }
            if (self::justSaid($announcement, $this->userId) || PushDevices::replaced($device)) return null;
            $payload = ['id' => $this->announcementId, 'title' => $announcement->title, 'body' => \App\Support\DailyStaffNotifications::personalized($announcement->body, $device->recipient_name), 'url' => $announcement->action_url, 'silent' => $announcement->sound === 'silent'];
        }
        return $payload;
    }

    /**
     * Someone posts three works or stories in a row: three notices with the same words, seconds apart. The inbox keeps
     * each with its own link, the phone rings once. A support message always rings: the same title there is a new message.
     */
    private static function justSaid(object $notice, int $userId): bool
    {
        if (!in_array($notice->audience, ['story', 'task-update', 'work-posted'], true) || str_starts_with((string) $notice->action_url, '/?support=')) return false;

        return DB::table('workspace_announcements as earlier')
            ->join('workspace_announcement_recipients as recipients', 'recipients.announcement_id', '=', 'earlier.id')
            ->where('recipients.user_id', $userId)->where('earlier.id', '<', $notice->id)
            ->where('earlier.created_at', '>=', \Carbon\Carbon::parse($notice->created_at)->subMinute())
            ->where('earlier.created_by', $notice->created_by)->where('earlier.audience', $notice->audience)
            ->where('earlier.title', $notice->title)->where('earlier.body', $notice->body)
            ->where('earlier.action_url', '<>', $notice->action_url)->exists();
    }
}
