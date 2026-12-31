<?php

namespace App\Support;

/**
 * Posts to a push service over a line that stays open. Most of the time of an alert went into a new
 * connection for each phone (0.4 s instead of 0.13 s), and the phones of one message are served one after the other.
 */
class OpenLine
{
    private static ?\CurlHandle $line = null;

    /** @return array{0:int,1:string|false,2:string} status (0 without an answer), body, error */
    public static function post(string $url, string $body, array $headers, bool $isHttp2 = false): array
    {
        // A reset forgets the request, not the connections.
        if (self::$line) curl_reset(self::$line); else self::$line = curl_init();
        curl_setopt_array(self::$line, [
            CURLOPT_URL => $url,
            CURLOPT_HTTP_VERSION => $isHttp2 ? CURL_HTTP_VERSION_2_0 : CURL_HTTP_VERSION_NONE,
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TCP_KEEPALIVE => 1,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 12,
        ]);
        $raw = curl_exec(self::$line);
        $status = $raw === false ? 0 : (int) curl_getinfo(self::$line, CURLINFO_RESPONSE_CODE);
        $error = curl_error(self::$line);
        // After trouble the next one starts on a fresh line.
        if ($raw === false) self::$line = null;
        return [$status, $raw, $error];
    }
}
