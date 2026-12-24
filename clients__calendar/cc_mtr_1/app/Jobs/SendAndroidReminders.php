<?php

namespace App\Jobs;

use App\Services\WorkspaceFcmPush;
use App\Support\AndroidReminders;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\{Cache, Crypt, DB};

/** Tells one Android phone which reminders to show now. Always the newest list, also when this runs late. */
class SendAndroidReminders implements ShouldQueue
{
    use Queueable;

    /** Firebase's limit for the data of one message is 4096 bytes. */
    private const BYTES = 3900;

    public int $tries = 4;
    public int $timeout = 60;

    public function __construct(public int $device)
    {
        $this->onConnection('workspace-push')->onQueue('workspace-push-android');
    }

    public function backoff(): array
    {
        return [10, 60, 300];
    }

    public function handle(WorkspaceFcmPush $fcm): void
    {
        $device = DB::table('android_reminder_devices')->find($this->device);
        if (!$device) return;
        $token = Crypt::decryptString($device->token);
        ['at' => $at, 'cards' => $cards, 'logos' => $logos] = AndroidReminders::message(json_decode($device->shown ?? '[]', true));
        // A logo is almost a message by itself. The phone keeps it, so each one travels once.
        foreach ($logos as $name => $logo) {
            $sent = 'android-logo:'.$device->id.':'.$name;
            if (Cache::has($sent)) continue;
            if (!$this->send($fcm, $device, $token, ['kind' => 'reminder-logo', 'name' => $name, 'logo' => $logo])) return;
            Cache::put($sent, 1, now()->addDays(20));
        }
        $data = fn () => ['kind' => 'reminders', 'at' => (string) $at, 'cards' => json_encode($cards, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)];
        foreach ([80, 40, 0] as $length) {
            if (strlen($data()['cards']) <= self::BYTES) break;
            foreach ($cards as &$card) $card['note'] = $length ? mb_strimwidth($card['note'], 0, $length, '…') : '';
            unset($card);
        }
        $this->send($fcm, $device, $token, $data(), 'reminders');
    }

    private function send(WorkspaceFcmPush $fcm, object $device, string $token, array $data, ?string $replaces = null): bool
    {
        $report = $fcm->data($token, $data, $replaces);
        if ($report->isSuccess()) return true;
        $status = $report->getResponse()?->getStatusCode();
        if ($status === 410) {
            // The app was removed from this phone.
            DB::table('android_reminder_devices')->where('id', $device->id)->where('token', $device->token)->delete();
            return false;
        }
        $error = new \RuntimeException('Android reminders were rejected ('.($status ?? 'network error').' '.$report->getReason().').');
        if ($status !== null && $status < 500 && !in_array($status, [401, 408, 429], true)) {
            $this->fail($error);
            return false;
        }
        throw $error;
    }
}
