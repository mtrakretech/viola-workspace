<?php

namespace App\Http\Controllers;

use App\Services\Attendance;
use Illuminate\Http\Request;

class WorkspaceAttendanceController extends Controller
{
    public function employees(Request $request, Attendance $attendance)
    {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(), 403);
        try {
            $data = $attendance->fetch();
        } catch (\Throwable $e) {
            return $this->unavailable();
        }
        return response()->json(['employees' => collect($data['employees'])->map(fn ($employee) => [
            'employee_id' => $employee['employee_id'], 'name' => $employee['name'],
        ])->values()])->header('Cache-Control', 'no-store');
    }

    public function today(Request $request, Attendance $attendance)
    {
        $user = $request->user();
        abort_unless($user->is_active && !$user->isClient(), 403);
        $date = now('Asia/Baghdad')->toDateString();
        $base = ['date' => $date, 'timezone' => 'Asia/Baghdad'];
        if ($user->attendance_employee_id === null) {
            return response()->json($base + ['state' => 'unlinked'])->header('Cache-Control', 'no-store');
        }
        try {
            $data = $attendance->fetch();
        } catch (\Throwable $e) {
            return $this->unavailable();
        }
        if (!collect($data['employees'])->contains(fn ($employee) => $employee['employee_id'] === $user->attendance_employee_id)) {
            return response()->json($base + ['state' => 'missing'])->header('Cache-Control', 'no-store');
        }
        // Calculated records already include corrections; never add raw punches or overtime again.
        $records = collect($data['records'])->filter(fn ($record) => $record['employee_id'] === $user->attendance_employee_id && $record['date'] === $date);
        return response()->json($base + [
            'state' => 'ready', 'seconds' => $records->sum('seconds'),
            'estimated' => $records->contains(fn ($record) => in_array($record['status'], ['Checked in', 'Open session — unverified'], true)),
            'fetchedAt' => now()->toIso8601String(),
        ])->header('Cache-Control', 'no-store');
    }

    private function unavailable()
    {
        return response()->json(['message' => 'Attendance service unavailable. Retrying automatically.'], 502)->header('Cache-Control', 'no-store');
    }
}
