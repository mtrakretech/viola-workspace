<?php

namespace App\Services;

use GuzzleHttp\Client;
use GuzzleHttp\Psr7\HttpFactory;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Minishlink\WebPush\MessageSentReport;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Psr\Http\Client\ClientInterface;

class WorkspaceWebPush
{
    public function __construct(private ?ClientInterface $client = null) {}

    public static function supportsEndpoint(string $endpoint): bool
    {
        if (!filter_var($endpoint, FILTER_VALIDATE_URL)) {
            return false;
        }
        if (WorkspaceApnsPush::isApnsEndpoint($endpoint)) {
            return true; // native iOS app (APNs)
        }
        if (WorkspaceFcmPush::isFcmEndpoint($endpoint)) {
            return true; // native Android app (FCM)
        }
        $url = parse_url($endpoint);
        $host = strtolower($url['host'] ?? '');
        if (($url['scheme'] ?? '') !== 'https' || ($url['port'] ?? 443) !== 443 ||
            isset($url['user']) || isset($url['pass']) || isset($url['fragment'])) {
            return false;
        }

        return in_array($host, ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'], true)
            || str_ends_with($host, '.web.push.apple.com')
            || str_ends_with($host, '.notify.windows.com');
    }

    public static function platform(object $device): string
    {
        $subscription = json_decode(Crypt::decryptString($device->subscription), true, flags: JSON_THROW_ON_ERROR);
        $endpoint = $subscription['endpoint'];
        if (WorkspaceApnsPush::isApnsEndpoint($endpoint) || str_contains((string)parse_url($endpoint, PHP_URL_HOST), 'web.push.apple.com')) return 'apple';
        if (WorkspaceFcmPush::isFcmEndpoint($endpoint) || parse_url($endpoint, PHP_URL_HOST) === 'fcm.googleapis.com') return 'android';
        return 'web';
    }

    private static function nativeLaunchUrl(?string $url): string
    {
        if (is_string($url) && (str_starts_with($url, '/clients-calendar/') || str_starts_with($url, '/?'))) {
            return '/?destination='.rawurlencode($url);
        }

        return '/?notifications=1';
    }

    public function send(object $device, array $payload): MessageSentReport
    {
        $keys = DB::table('workspace_push_keys')->find(1);
        if (!$keys) {
            throw new \RuntimeException('Workspace push keys are not configured.');
        }
        $subscription = json_decode(Crypt::decryptString($device->subscription), true, flags: JSON_THROW_ON_ERROR);
        if (WorkspaceApnsPush::isApnsEndpoint($subscription['endpoint'])) {
            $payload['url'] = self::nativeLaunchUrl($payload['url'] ?? null);
            return app(WorkspaceApnsPush::class)->send($subscription['endpoint'], $payload);
        }
        if (WorkspaceFcmPush::isFcmEndpoint($subscription['endpoint'])) {
            $payload['url'] = self::nativeLaunchUrl($payload['url'] ?? null);
            return app(WorkspaceFcmPush::class)->send($subscription['endpoint'], $payload);
        }
        if (!self::supportsEndpoint($subscription['endpoint'])) {
            throw new \UnexpectedValueException('Unsupported browser push service.');
        }
        // Browser toasts (including Windows Edge) may ignore automatic RTL.
        // Supply both the notification direction and explicit paragraph marks.
        foreach (['title', 'body'] as $field) {
            $payload[$field] = \App\Support\DailyStaffNotifications::androidText((string) ($payload[$field] ?? ''));
        }
        $payload['dir'] = preg_match('/[\x{0600}-\x{06ff}]/u', $payload['title'].$payload['body']) ? 'rtl' : 'ltr';
        $factory = new HttpFactory();
        $push = new WebPush(
            ['VAPID' => [
                'subject' => $keys->subject,
                'publicKey' => $keys->public_key,
                'privateKey' => Crypt::decryptString($keys->private_key),
            ]],
            ['TTL' => 86400, 'urgency' => 'high'],
            $this->client ?? new Client(['connect_timeout' => 5, 'timeout' => 12, 'allow_redirects' => false]),
            $factory,
            $factory,
        );

        return $push->sendOneNotification(
            Subscription::create($subscription + ['contentEncoding' => 'aes128gcm']),
            json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
        );
    }
}
