<?php

namespace App\Services;

use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use Illuminate\Support\Facades\Cache;
use Minishlink\WebPush\MessageSentReport;

/**
 * Sends Workspace alerts to the native iOS app through APNs.
 * The app registers a Web-Push-shaped subscription whose endpoint is
 * https://apns.violakrd.app/<device-token>, so existing subscribe/status/test
 * routes and DeliverWorkspaceWebPush keep working unchanged.
 */
class WorkspaceApnsPush
{
    public const HOST = 'apns.violakrd.app';

    public static function isApnsEndpoint(string $endpoint): bool
    {
        $url = parse_url($endpoint);
        return ($url['scheme'] ?? '') === 'https'
            && strtolower($url['host'] ?? '') === self::HOST
            && preg_match('#^/[0-9a-fA-F]{64,200}$#', $url['path'] ?? '') === 1;
    }

    public function send(string $endpoint, array $payload): MessageSentReport
    {
        return $this->deliver(ltrim((string) parse_url($endpoint, PHP_URL_PATH), '/'), json_encode(self::message($payload), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE), 'alert');
    }

    /** @return array<string, mixed> the alert as Apple wants it */
    public static function message(array $payload): array
    {
        $aps = ['alert' => ['title' => (string) ($payload['title'] ?? 'Viola Workspace'), 'body' => (string) ($payload['body'] ?? '')]];
        if (empty($payload['silent'])) {
            // Active dashboard sound (downloaded by the app into Library/Sounds); bundled m4.wav otherwise.
            $aps['sound'] = $payload['sound'] ?? (\App\Models\WorkspaceNotificationSound::active()?->fileName() ?? 'm4.wav');
        }
        if (isset($payload['chat'])) {
            // The app may put the picture of the chat on it before it shows, and those of one chat lie together.
            $aps += ['mutable-content' => 1, 'thread-id' => 'chat-'.$payload['chat']];
        }
        return ['aps' => $aps] + array_filter([
            'url' => $payload['url'] ?? null,
            'id' => $payload['id'] ?? null,
            'chat' => $payload['chat'] ?? null,
            'look' => $payload['look'] ?? null,
            'face' => $payload['face'] ?? null,
        ], fn ($v) => $v !== null);
    }

    /** Shows nothing: only lets the closed app run for some seconds. iOS decides when, and not at all after a force-quit. */
    public function wake(string $endpoint, array $extra = []): MessageSentReport
    {
        return $this->deliver(ltrim((string) parse_url($endpoint, PHP_URL_PATH), '/'), json_encode(['aps' => ['content-available' => 1]] + $extra, JSON_THROW_ON_ERROR), 'background');
    }

    /** Starts, changes or ends one Live Activity. The message is ready-made JSON of at most 4 KB. */
    public function liveActivity(string $token, string $body, bool $quiet = false): MessageSentReport
    {
        return $this->deliver($token, $body, 'liveactivity', '.push-type.liveactivity', $quiet);
    }

    private function deliver(string $token, string $body, string $type, string $topic = '', bool $quiet = false): MessageSentReport
    {
        $cfg = config('services.apns');
        $host = filter_var($cfg['production'], FILTER_VALIDATE_BOOL) ? 'api.push.apple.com' : 'api.sandbox.push.apple.com';
        $url = "https://{$host}/3/device/{$token}";
        $headers = [
            'authorization: bearer '.$this->jwt($cfg),
            'apns-topic: '.$cfg['topic'].$topic,
            'apns-push-type: '.$type,
            'apns-priority: '.($type === 'background' || $quiet ? 5 : 10),   // Apple refuses 10 for silent ones, and counts only 10 against a card's limit
            'apns-expiration: '.(time() + ($type === 'alert' ? 86400 : 3600)),
            'content-type: application/json',
        ];
        $request = new Request('POST', $url, [], $body);

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_HTTP_VERSION => CURL_HTTP_VERSION_2_0,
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

        if ($raw === false || $status === 0) {
            return new MessageSentReport($request, null, false, $error ?: 'APNs network error');
        }
        $reason = json_decode((string) $raw, true)['reason'] ?? 'OK';
        // Map dead tokens to 410 so the job deletes the device (isSubscriptionExpired()).
        if (in_array($reason, ['Unregistered'], true)) {
            $status = 410;
        }
        if ($reason === 'ExpiredProviderToken' || $reason === 'InvalidProviderToken') {
            Cache::forget('workspace-apns-jwt');
        }

        return new MessageSentReport($request, new Response($status, [], (string) $raw), $status === 200, $reason);
    }

    private function jwt(array $cfg): string
    {
        return Cache::remember('workspace-apns-jwt', 50 * 60, function () use ($cfg) {
            if (empty($cfg['key_id']) || !is_readable($cfg['key_path'])) {
                throw new \RuntimeException('APNs key is not configured.');
            }
            $b64 = fn (string $s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
            $input = $b64(json_encode(['alg' => 'ES256', 'kid' => $cfg['key_id']]))
                .'.'.$b64(json_encode(['iss' => $cfg['team_id'], 'iat' => time()]));
            $key = openssl_pkey_get_private(file_get_contents($cfg['key_path']));
            if (!$key || !openssl_sign($input, $der, $key, OPENSSL_ALGO_SHA256)) {
                throw new \RuntimeException('Could not sign the APNs token.');
            }
            return $input.'.'.$b64(self::derToRaw($der));
        });
    }

    /** Convert an OpenSSL DER ECDSA signature to the 64-byte R||S form JWT expects. */
    private static function derToRaw(string $der): string
    {
        $offset = 3 + (ord($der[1]) & 0x80 ? (ord($der[1]) & 0x7f) : 0);
        $rLen = ord($der[$offset]);
        $r = substr($der, $offset + 1, $rLen);
        $offset += 1 + $rLen + 1;
        $sLen = ord($der[$offset]);
        $s = substr($der, $offset + 1, $sLen);
        $fix = fn (string $v) => str_pad(ltrim($v, "\x00"), 32, "\x00", STR_PAD_LEFT);
        return $fix($r).$fix($s);
    }
}
