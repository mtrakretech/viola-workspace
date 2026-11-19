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
        $records = collect($data['records'])->filter(fn ($record) => $record['employee_id'] === $user->attendance_employee_id && $record['date'] === $date);
        // Use the attendance provider's calculated daily total, including its corrections.
        $seconds = (int) $records->sum('seconds');
        $estimated = $records->contains(fn ($record) => in_array($record['status'], ['Checked in', 'Open session — unverified'], true));
        return response()->json($base + [
            'state' => 'ready', 'seconds' => $seconds, 'estimated' => $estimated,
            'fetchedAt' => now()->toIso8601String(),
        ])->header('Cache-Control', 'no-store');
    }

    public function teamToday(Request $request, Attendance $attendance)
    {
        $user = $request->user();
        abort_unless($user->is_active && ($user->isSuperAdmin() || $user->hasRole('manager')), 403);
        try { $data = $attendance->fetch(); } catch (\Throwable $e) { return $this->unavailable(); }
        $date = now('Asia/Baghdad')->toDateString();
        $employees = collect($data['employees'])->keyBy('employee_id');
        $recordsByEmployee = collect($data['records'])->where('date', $date)->groupBy('employee_id');
        $users = \App\Models\User::query()->where('is_active', true)->whereNotNull('attendance_employee_id')->orderBy('name')->get(['id', 'name', 'avatar', 'attendance_employee_id']);
        // Build the team view from local account links. Never infer a person's time
        // from a neighboring attendance row or show an unlinked upstream employee.
        $items = $users->filter(fn ($member) => $employees->has($member->attendance_employee_id))->map(function ($member) use ($recordsByEmployee) {
            $records = $recordsByEmployee->get($member->attendance_employee_id, collect());
            $estimated = $records->contains(fn ($record) => in_array($record['status'], ['Checked in', 'Open session — unverified'], true));
            return ['id' => $member->id, 'name' => $member->name, 'avatar' => $member->avatar_url, 'seconds' => $records->isEmpty() ? null : (int) $records->sum('seconds'), 'estimated' => $estimated];
        })->values();
        return response()->json(['date' => $date, 'items' => $items])->header('Cache-Control', 'private, no-store');
    }

    private function unavailable()
    {
        return response()->json(['message' => 'Attendance service unavailable. Retrying automatically.'], 502)->header('Cache-Control', 'no-store');
    }
}
