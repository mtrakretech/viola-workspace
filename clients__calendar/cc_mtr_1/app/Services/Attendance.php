<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

class Attendance
{
    public function fetch(): array
    {
        $request = Http::acceptJson()->connectTimeout(3)->timeout(10);
        // ponytail: upstream is public today; set ATTENDANCE_API_TOKEN when it requires bearer authentication.
        if ($token = config('services.attendance.token')) {
            $request = $request->withToken($token);
        }
        $data = $request->get('https://atten.mtrsoft.work/api/v1/employees')->throw()->json();
        return Validator::make(is_array($data) ? $data : [], [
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
    }
}
