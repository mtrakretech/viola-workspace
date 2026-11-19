<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class DashboardWeatherController extends Controller
{
    private const CITIES = [
        'Erbil' => '36.1911/44.0092',
        'Duhok' => '36.86608/42.9879',
        'Akre' => '36.76038/43.89428',
    ];

    public function __invoke(string $city)
    {
        abort_unless(isset(self::CITIES[$city]), 404);
        $settings = config('services.weatherkit');
        if (! $settings['team'] || ! $settings['service'] || ! $settings['key'] || ! $settings['private_key_path']) {
            return response()->noContent();
        }

        $today = now('Asia/Baghdad')->startOfDay();
        $weekStart = $today->copy()->subDays(($today->dayOfWeek + 1) % 7);
        $nextSaturday = $weekStart->copy()->addWeek();

        try {
            $data = Cache::remember("dashboard-weatherkit-v2:{$city}:" . $today->toDateString(), 300, function () use ($city, $settings, $weekStart, $nextSaturday) {
                $apple = Http::baseUrl('https://weatherkit.apple.com')->withToken($this->token($settings))->timeout(6);
                $forecast = $apple->get('/api/v1/weather/en/' . self::CITIES[$city], [
                    'dataSets' => 'currentWeather,forecastDaily',
                    'timezone' => 'Asia/Baghdad',
                    'dailyStart' => $weekStart->toAtomString(),
                    'dailyEnd' => $nextSaturday->toAtomString(),
                ])->throw()->json();
                $attribution = Cache::remember('dashboard-weatherkit-attribution', 86400, fn () =>
                    $apple->get('/attribution/en')->throw()->json()
                );
                $current = $forecast['currentWeather'] ?? null;
                $days = $forecast['forecastDaily']['days'] ?? [];
                if (! isset($current['temperature'], $current['conditionCode']) || ! $days ||
                    ! isset($attribution['logoDark@1x'])) {
                    throw new RuntimeException('Incomplete WeatherKit data');
                }

                return [
                    'current' => $current,
                    'days' => $days,
                    'attribution' => [
                        'logo' => 'https://weatherkit.apple.com' . $attribution['logoDark@1x'],
                        'legal' => $current['metadata']['attributionURL'] ?? 'https://weatherkit.apple.com/legal-attribution.html',
                    ],
                ];
            });

            return response()->json($data)->header('Cache-Control', 'private, no-store');
        } catch (\Exception $exception) {
            return response()->json(['message' => 'Apple Weather is temporarily unavailable.'], 502);
        }
    }

    private function token(array $settings): string
    {
        $encode = static fn (string $value): string => rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
        $header = ['alg' => 'ES256', 'kid' => $settings['key'], 'id' => $settings['team'] . '.' . $settings['service']];
        $issued = time();
        $payload = ['iss' => $settings['team'], 'sub' => $settings['service'], 'iat' => $issued, 'exp' => $issued + 900];
        $message = $encode(json_encode($header, JSON_THROW_ON_ERROR)) . '.' . $encode(json_encode($payload, JSON_THROW_ON_ERROR));
        $path = $settings['private_key_path'];
        if (! is_file($path) || ! is_readable($path) ||
            ! openssl_sign($message, $der, file_get_contents($path), OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('Unable to sign WeatherKit request');
        }

        // OpenSSL returns two DER integers. ES256 JWT uses two fixed-width, unsigned integers.
        $signature = '';
        $offset = 2;
        for ($part = 0; $part < 2; $part++) {
            if (($der[$offset] ?? null) !== "\x02" || ! isset($der[$offset + 1])) {
                throw new RuntimeException('Invalid WeatherKit signature');
            }
            $length = ord($der[$offset + 1]);
            $integer = ltrim(substr($der, $offset + 2, $length), "\0");
            if (strlen($integer) > 32) {
                throw new RuntimeException('WeatherKit requires a P-256 key');
            }
            $signature .= str_pad($integer, 32, "\0", STR_PAD_LEFT);
            $offset += 2 + $length;
        }

        return $message . '.' . $encode($signature);
    }
}
