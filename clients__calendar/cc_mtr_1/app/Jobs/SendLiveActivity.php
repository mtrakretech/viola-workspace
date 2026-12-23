<?php

namespace App\Jobs;

use App\Services\WorkspaceApnsPush;
use App\Support\LiveActivities;
use App\Support\TinyLogo;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/** Tells one iPhone to show, change or close one reminder. */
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

        $report = $apns->liveActivity(Crypt::decryptString($token), $this->message($row));
        if ($report->isSuccess()) return;
        $status = $report->getResponse()?->getStatusCode();
        if ($status === 410 || in_array($report->getReason(), ['BadDeviceToken', 'ExpiredToken'], true)) {
            // The app was removed, or the person closed this reminder on the phone.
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
        if ($this->event === 'start') LiveActivities::ended($this->activity);
    }

    private function message(object $row): string
    {
        $content = json_decode($row->content, true);
        $aps = ['timestamp' => now()->timestamp, 'event' => $this->event];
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
        $aps['relevance-score'] = $content['late'] ? 10 : max(20, 100 - intdiv($content['due'] - now()->timestamp, 120));
        if ($this->event === 'update') return self::json(['aps' => $aps]);

        $aps += [
            'input-push-token' => 1,
            'attributes-type' => 'ViolaReminderAttributes',
            'attributes' => ['ticket' => LiveActivities::ticket($row->id), 'reminder' => $row->reminder, 'logo' => TinyLogo::base64($this->client($row->reminder)) ?? ''],
            // Apple requires an alert to start one. No sound: the normal reminder notification has it.
            'alert' => ['title' => $content['name'], 'body' => $content['note'] ?: 'Reminder'],
        ];
        if (strlen(self::json(['aps' => $aps])) > self::BYTES) $aps['alert']['body'] = mb_strimwidth($aps['alert']['body'], 0, 40, '…');
        if (strlen(self::json(['aps' => $aps])) > self::BYTES) $aps['attributes']['logo'] = '';
        return self::json(['aps' => $aps]);
    }

    private function client(string $reminder): ?\App\Models\Client
    {
        $id = (int) substr($reminder, 1);
        return \App\Models\Client::find($reminder[0] === 'r'
            ? DB::table('calendar_reminders')->where('id', $id)->value('client_id')
            : DB::table('task_reminders')->join('tasks', 'tasks.id', '=', 'task_reminders.task_id')->where('task_reminders.id', $id)->value('tasks.client_id'));
    }

    private static function json(array $message): string
    {
        return json_encode($message, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
