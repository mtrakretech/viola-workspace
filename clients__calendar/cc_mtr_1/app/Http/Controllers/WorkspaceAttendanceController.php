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
        abort_unless($user->is_active && ($user->isSuperAdmin() || $user->hasPermission('workspace-attendance')), 403);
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

    public function teamToday(Request $request, Attendance $attendance)
    {
        $user = $request->user();
        abort_unless($user->is_active && ($user->isSuperAdmin() || $user->hasRole('manager')), 403);
        try { $data = $attendance->fetch(); } catch (\Throwable $e) { return $this->unavailable(); }
        $date = now('Asia/Baghdad')->toDateString();
        $users = \App\Models\User::query()->where('is_active', true)->whereNotNull('attendance_employee_id')->get(['id', 'name', 'avatar', 'attendance_employee_id']);
        $items = collect($data['employees'])->map(function ($employee) use ($users, $data, $date) {
            $member = $users->first(fn ($user) => $user->attendance_employee_id === $employee['employee_id']);
            $records = collect($data['records'])->filter(fn ($entry) => $entry['employee_id'] === $employee['employee_id'] && $entry['date'] === $date);
            return ['id' => $member?->id ?? 'attendance:'.$employee['employee_id'], 'name' => $member?->name ?? $employee['name'], 'avatar' => $member?->avatar_url, 'seconds' => $records->isEmpty() ? null : $records->sum('seconds'), 'estimated' => $records->contains(fn ($entry) => in_array($entry['status'], ['Checked in', 'Open session — unverified'], true))];
        })->values();
        return response()->json(['date' => $date, 'items' => $items])->header('Cache-Control', 'private, no-store');
    }

    private function unavailable()
    {
        return response()->json(['message' => 'Attendance service unavailable. Retrying automatically.'], 502)->header('Cache-Control', 'no-store');
    }
}
