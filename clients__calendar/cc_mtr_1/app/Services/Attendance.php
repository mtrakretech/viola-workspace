<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

class Attendance
{
    public const CACHE_KEY = 'workspace:attendance:employees';

    /**
     * Upstream attendance, shared for 15 seconds: the timer, the team list and
     * daily notices all read it, and each fresh call costs a slow external round trip.
     * Failures are not cached. Management changes call forget().
     */
    public function fetch(): array
    {
        $seconds = (int) config('services.attendance.cache_seconds', 15);
        return $seconds > 0 ? \Illuminate\Support\Facades\Cache::remember(self::CACHE_KEY, $seconds, fn () => $this->fetchFresh()) : $this->fetchFresh();
    }

    public static function forget(): void
    {
        \Illuminate\Support\Facades\Cache::forget(self::CACHE_KEY);
    }

    private function fetchFresh(): array
    {
        $request = Http::acceptJson()->connectTimeout(3)->timeout(10);
        // ponytail: upstream is public today; set ATTENDANCE_API_TOKEN when it requires bearer authentication.
        if ($token = config('services.attendance.token')) {
            $request = $request->withToken($token);
        }
        $data = $request->get('https://atten.mtrsoft.work/api/v1/employees')->throw()->json();
        $data = Validator::make(is_array($data) ? $data : [], [
            'timezone' => ['required', 'in:Asia/Baghdad'],
            'employees' => ['present', 'array'],
            'employees.*.employee_id' => ['required', 'string', 'max:100', 'distinct:strict'],
            'employees.*.name' => ['required', 'string', 'max:255'],
            'punches' => ['sometimes', 'array'],
            'punches.*.employee_id' => ['sometimes', 'required', 'string', 'max:100'],
            'punches.*.timestamp' => ['sometimes', 'required', 'date_format:Y-m-d\TH:i:s'],
            'records' => ['present', 'array'],
            'records.*.employee_id' => ['required', 'string', 'max:100'],
            'records.*.date' => ['required', 'date_format:Y-m-d'],
            'records.*.seconds' => ['required', 'integer', 'min:0', 'max:86400'],
            'records.*.status' => ['required', 'string', 'max:100'],
            'records.*.arrival' => ['sometimes', 'nullable', 'date_format:Y-m-d\TH:i:s'],
            'records.*.departure' => ['sometimes', 'nullable', 'date_format:Y-m-d\TH:i:s'],
        ])->validate();
        $data['records'] = self::countOpenDays($data['records']);
        return $data;
    }

    /**
     * After a corrected arrival the provider answers "Awaiting departure" with 0 seconds and stops counting.
     * That person is still at work, so today's time runs from the corrected arrival, as for everyone who is checked in.
     */
    public static function countOpenDays(array $records): array
    {
        $now = now('Asia/Baghdad');
        return array_map(function ($record) use ($now) {
            $arrival = $record['arrival'] ?? null;
            if (($record['status'] ?? null) !== 'Awaiting departure' || ! is_string($arrival) || ! empty($record['departure'])
                || ! str_starts_with($arrival, $now->toDateString() . 'T')) return $record;
            $seconds = $now->getTimestamp() - \Carbon\Carbon::parse($arrival, 'Asia/Baghdad')->getTimestamp();
            return ['seconds' => max(0, (int) ($record['seconds'] ?? 0), $seconds), 'status' => 'Checked in'] + $record;
        }, $records);
    }
}
