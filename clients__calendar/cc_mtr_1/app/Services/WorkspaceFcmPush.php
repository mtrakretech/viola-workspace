<?php

namespace App\Services;

use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use Illuminate\Support\Facades\Cache;
use Minishlink\WebPush\MessageSentReport;

/**
 * Sends Workspace alerts to the native Android app through Firebase Cloud Messaging (HTTP v1).
 * The app registers a Web-Push-shaped subscription whose endpoint is
 * https://fcm.violakrd.app/<fcm-token>, so subscribe/status/test routes and
 * DeliverWorkspaceWebPush keep working unchanged.
 */
class WorkspaceFcmPush
{
    public const HOST = 'fcm.violakrd.app';

    public static function isFcmEndpoint(string $endpoint): bool
    {
        $url = parse_url($endpoint);
        $token = rawurldecode(ltrim($url['path'] ?? '', '/'));
        return ($url['scheme'] ?? '') === 'https'
            && strtolower($url['host'] ?? '') === self::HOST
            && preg_match('/^[A-Za-z0-9_:\-]{100,4096}$/', $token) === 1;
    }

    public function send(string $endpoint, array $payload): MessageSentReport
    {
        return $this->data(rawurldecode(ltrim((string) parse_url($endpoint, PHP_URL_PATH), '/')), self::fields($payload));
    }

    /** @return array<string, string> what the app reads */
    public static function fields(array $payload): array
    {
        $active = array_key_exists('sound_id', $payload) ? null : \App\Models\WorkspaceNotificationSound::active();
        $payload['sound_id'] ??= $active?->id;
        $payload['sound_url'] ??= $active?->publicUrl();
        return array_filter([
            'sound_id' => isset($payload['sound_id']) ? (string) $payload['sound_id'] : null,
            'sound_url' => isset($payload['sound_url']) ? (string) $payload['sound_url'] : null,
            'title' => \App\Support\DailyStaffNotifications::androidText((string) ($payload['title'] ?? 'Viola Workspace')),
            'body' => \App\Support\DailyStaffNotifications::androidText((string) ($payload['body'] ?? '')),
            'url' => isset($payload['url']) ? (string) $payload['url'] : null,
            'id' => isset($payload['id']) ? (string) $payload['id'] : null,
            'silent' => !empty($payload['silent']) ? '1' : null,
            'chat' => $payload['chat'] ?? null,
            'look' => $payload['look'] ?? null,
            'face' => $payload['face'] ?? null,
        ], fn ($v) => $v !== null);
    }

    /**
     * A message for the app itself; the app decides what to show.
     * @param array<string, string> $data 4096 bytes at most
     * @param string|null $replaces a phone that was offline gets only the newest message with this name
     * @param bool $urgent false: a sleeping phone may wait, so the urgent ones keep their right to wake it
     */
    public function data(string $token, array $data, ?string $replaces = null, bool $urgent = true): MessageSentReport
    {
        $account = $this->account();
        $url = 'https://fcm.googleapis.com/v1/projects/'.$account['project_id'].'/messages:send';
        $body = json_encode(['message' => [
            'token' => $token,
            'data' => $data,
            'android' => ['priority' => $urgent ? 'HIGH' : 'NORMAL', 'ttl' => '86400s'] + ($replaces ? ['collapse_key' => $replaces] : []),
        ]], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        $request = new Request('POST', $url, [], $body);

        [$status, $raw, $error] = $this->post($url, $body, [
            'authorization: Bearer '.$this->accessToken($account),
            'content-type: application/json; charset=utf-8',
        ]);
        if ($status === 0) {
            return new MessageSentReport($request, null, false, $error ?: 'FCM network error');
        }
        $json = json_decode((string) $raw, true) ?: [];
        $reason = $json['error']['status'] ?? 'OK';
        foreach ($json['error']['details'] ?? [] as $d) {
            $reason = $d['errorCode'] ?? $reason;
        }
        if ($status === 401) {
            Cache::forget('workspace-fcm-token');
        }
        // Dead or foreign tokens -> 410 so the job deletes the device (isSubscriptionExpired()).
        if (in_array($reason, ['UNREGISTERED', 'SENDER_ID_MISMATCH'], true)
            || ($status === 400 && $reason === 'INVALID_ARGUMENT' && str_contains((string) $raw, 'token'))) {
            $status = 410;
        }

        return new MessageSentReport($request, new Response($status, [], (string) $raw), $status === 200, $reason);
    }

    private function account(): array
    {
        $path = config('services.fcm.credentials');
        if (!$path || !is_readable($path)) {
            throw new \RuntimeException('FCM service account is not configured.');
        }
        $account = json_decode(file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
        if (empty($account['client_email']) || empty($account['private_key']) || empty($account['project_id'])) {
            throw new \RuntimeException('FCM service account file is incomplete.');
        }
        return $account;
    }

    private function accessToken(array $account): string
    {
        return Cache::remember('workspace-fcm-token', 50 * 60, function () use ($account) {
            $b64 = fn (string $s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
            $now = time();
            $input = $b64(json_encode(['alg' => 'RS256', 'typ' => 'JWT']))
                .'.'.$b64(json_encode([
                    'iss' => $account['client_email'],
                    'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
                    'aud' => 'https://oauth2.googleapis.com/token',
                    'iat' => $now,
                    'exp' => $now + 3600,
                ]));
            if (!openssl_sign($input, $sig, $account['private_key'], OPENSSL_ALGO_SHA256)) {
                throw new \RuntimeException('Could not sign the FCM token request.');
            }
            [$status, $raw] = $this->post('https://oauth2.googleapis.com/token', http_build_query([
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $input.'.'.$b64($sig),
            ]), ['content-type: application/x-www-form-urlencoded']);
            $token = json_decode((string) $raw, true)['access_token'] ?? null;
            if ($status !== 200 || !$token) {
                throw new \RuntimeException('FCM authorization failed ('.$status.').');
            }
            return $token;
        });
    }

    /** @return array{0:int,1:string|false,2:string} */
    private function post(string $url, string $body, array $headers): array
    {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 12,
        ]);
        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $error = curl_error($ch);
        curl_close($ch);
        return [$raw === false ? 0 : $status, $raw, $error];
    }
}
