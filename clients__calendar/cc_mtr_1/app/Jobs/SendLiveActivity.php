<?php

namespace App\Jobs;

use App\Services\WorkspaceApnsPush;
use App\Support\LiveActivities;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/** Tells one iPhone to show, change or close one reminder. "check" repeats what it shows, only to hear whether it is still there. */
class SendLiveActivity implements ShouldQueue
{
    use Queueable;

    /** Apple's limit for the whole message is 4096 bytes. */
    private const BYTES = 4000;

    public int $tries = 4;
    public int $timeout = 25;

    public function __construct(public int $activity, public string $event)
    {
        $this->onConnection('workspace-push')->onQueue('workspace-push-apple');
    }

    public function backoff(): array
    {
        return [10, 60, 300];
    }

    public function handle(WorkspaceApnsPush $apns): void
    {
        $row = DB::table('live_activities')->find($this->activity);
        if (!$row || ($this->event !== 'end' && $row->ended_at)) return;
        $start = $this->event === 'start';
        $token = $start ? DB::table('live_activity_devices')->where('id', $row->device_id)->where('user_id', $row->user_id)->value('token') : $row->token;
        if (!$token) {
            if ($start) LiveActivities::ended($row->id);
            return;
        }

        $report = $apns->liveActivity(Crypt::decryptString($token), $this->message($row), $this->event === 'check');
        if ($report->isSuccess()) return;
        $status = $report->getResponse()?->getStatusCode();
        if ($status === 410 || in_array($report->getReason(), ['BadDeviceToken', 'ExpiredToken'], true)) {
            // The app was removed, or this card was swiped away. A swiped one comes back with the next round: reminders stay until they are done.
            LiveActivities::ended($row->id);
            if ($start) DB::table('live_activity_devices')->where('id', $row->device_id)->where('token', $token)->delete();
            return;
        }
        $error = new \RuntimeException('A Live Activity was rejected ('.($status ?? 'network error').' '.$report->getReason().').');
        if ($status !== null && $status < 500 && $status !== 429 && !in_array($report->getReason(), ['ExpiredProviderToken', 'InvalidProviderToken'], true)) {
            $this->fail($error);
            return;
        }
        throw $error;
    }

    /** Never shown, so it must not take a place on that phone. */
    public function failed(?\Throwable $error): void
    {
        if ($this->event === 'start') LiveActivities::ended($this->activity, true);
    }

    private function message(object $row): string
    {
        $content = json_decode($row->content, true);
        $aps = ['timestamp' => now()->timestamp, 'event' => $this->event === 'check' ? 'update' : $this->event];
        if ($this->event === 'end') {
            // A task reminder leaves the list the moment it is due: let "time's up" stay for a quarter of an hour.
            $aps['dismissal-date'] = $row->reminder[0] === 't' && $content['due'] <= now()->timestamp && $content['due'] > now()->timestamp - 900 ? $content['due'] + 900 : now()->timestamp - 1;
            $aps['content-state'] = ['late' => $content['due'] <= now()->timestamp] + $content;
            return self::json(['aps' => $aps]);
        }
        $aps['content-state'] = $content;
        // At its time the phone turns the card into "overdue" by itself, even without a connection.
        if ($content['due'] > now()->timestamp) $aps['stale-date'] = $content['due'];
        // The one that comes next takes the Dynamic Island.
        $aps['relevance-score'] = LiveActivities::score($content);
        if ($this->event !== 'start') return self::json(['aps' => $aps]);

        $aps += [
            'input-push-token' => 1,
            'attributes-type' => 'ViolaReminderAttributes',
            'attributes' => LiveActivities::attributes($row->id, $row->reminder),
            // Apple requires an alert to start one. No sound: the normal reminder notification has it.
            'alert' => ['title' => $content['name'], 'body' => $content['note'] ?: 'Reminder'],
        ];
        if (strlen(self::json(['aps' => $aps])) > self::BYTES) $aps['alert']['body'] = mb_strimwidth($aps['alert']['body'], 0, 40, '…');
        if (strlen(self::json(['aps' => $aps])) > self::BYTES) $aps['attributes']['logo'] = '';
        return self::json(['aps' => $aps]);
    }

    private static function json(array $message): string
    {
        return json_encode($message, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
