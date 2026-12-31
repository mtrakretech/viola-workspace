<?php

namespace App\Support;

use App\Services\WorkspaceApnsPush;
use App\Services\WorkspaceFcmPush;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/**
 * One phone can hold several addresses: from the app before the native one, from a new installation, from its browser.
 * Apple and Google may accept all of them, so the same alert came twice. Nothing is deleted here: an address only
 * waits while a newer one of the same phone really receives alerts.
 */
final class PushDevices
{
    /** The first native app. An address nobody renewed since then belongs to the app before it. */
    private const NATIVE_SINCE = '2026-12-29 00:00:00';

    /** What registered an address, kept inside its encrypted subscription. */
    public static function source(?string $agent): ?string
    {
        $agent = (string) $agent;
        if (str_contains($agent, 'ViolaNative')) return 'native';
        if (str_contains($agent, 'ViolaWorkspaceApp')) return 'old-app';
        if (preg_match('/iPhone|iPod/', $agent)) return 'iphone-browser';
        return str_contains($agent, 'Android') ? 'android-browser' : null;
    }

    /** True when another address of the same person and phone gets the alert already. */
    public static function replaced(object $device): bool
    {
        $rows = DB::table('workspace_push_subscriptions')->where('user_id', $device->user_id)->get();
        if ($rows->count() < 2) return false;
        $mine = self::read($device);
        $newer = $rows->filter(function (object $row) use ($device, $mine) {
            if ((int) $row->id === (int) $device->id) return false;
            try { $other = self::read($row); } catch (\Throwable) { return false; }
            if (!$other['phone']) return false;
            // The same keys are the same installation: only its newest address counts.
            if ($other['key'] === $mine['key'] && $other['phone'] === $mine['phone']) {
                return [$row->updated_at, (int) $row->id] > [$device->updated_at, (int) $device->id];
            }
            return $mine['old'] === $other['phone'] && !$other['old'];
        });

        // An address that never took an alert must not silence one that does.
        return $newer->isNotEmpty() && DB::table('workspace_push_deliveries')
            ->whereIn('device_id', $newer->pluck('id'))->where('status', 'accepted')->exists();
    }

    /** True for the native app itself, which is the only one that can open a chat. */
    public static function isNative(object $device): bool
    {
        $one = self::read($device);
        return $one['phone'] !== null && $one['old'] === null;
    }

    /** @return array{key: string, phone: ?string, old: ?string} phone: the app's own address; old: the kind of phone whose native app replaces it */
    private static function read(object $row): array
    {
        $saved = json_decode(Crypt::decryptString($row->subscription), true, flags: JSON_THROW_ON_ERROR);
        $phone = WorkspaceApnsPush::isApnsEndpoint($saved['endpoint']) ? 'iphone' : (WorkspaceFcmPush::isFcmEndpoint($saved['endpoint']) ? 'android' : null);
        $source = $saved['source'] ?? ($phone && $row->updated_at < self::NATIVE_SINCE ? 'old-app' : null);
        $old = match ($source) {
            'old-app' => $phone,
            'iphone-browser' => 'iphone',
            'android-browser' => 'android',
            default => null,
        };

        return ['key' => (string) ($saved['keys']['p256dh'] ?? ''), 'phone' => $phone, 'old' => $old];
    }
}
