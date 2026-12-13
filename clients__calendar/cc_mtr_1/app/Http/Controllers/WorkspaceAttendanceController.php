<?php

namespace App\Http\Controllers;

use App\Services\Attendance;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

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
        abort_unless($user->is_active && ($user->attendance_employee_id !== null || $user->isSuperAdmin()), 403);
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
        $punches = $this->punchesByEmployee($data, $date)->get($user->attendance_employee_id, collect());

        return response()->json($base + $this->punchTimes($records, $punches) + [
            'state' => 'ready', 'seconds' => $seconds,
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
        $punchesByEmployee = $this->punchesByEmployee($data, $date);
        $users = \App\Models\User::query()->where('is_active', true)->whereNotNull('attendance_employee_id')->orderBy('name')->get(['id', 'name', 'avatar', 'attendance_employee_id']);
        $onLeave = \Illuminate\Support\Facades\DB::table('workspace_attendance_requests')
            ->where('kind', 'time_off')->where('status', 'approved')
            ->where('start_date', '<=', $date)->where('end_date', '>=', $date)
            ->whereIn('user_id', $users->modelKeys())
            ->distinct()->pluck('user_id')->flip();
        // Build the team view from local account links. Never infer a person's time
        // from a neighboring attendance row or show an unlinked upstream employee.
        $items = $users->filter(fn ($member) => $employees->has($member->attendance_employee_id))->map(function ($member) use ($recordsByEmployee, $punchesByEmployee, $onLeave) {
            $records = $recordsByEmployee->get($member->attendance_employee_id, collect());
            $punches = $punchesByEmployee->get($member->attendance_employee_id, collect());
            return [
                'id' => $member->id, 'name' => $member->name, 'avatar' => $member->avatar_url,
                'onLeave' => $onLeave->has($member->id),
                'seconds' => $records->isEmpty() ? null : (int) $records->sum('seconds'),
            ] + $this->punchTimes($records, $punches);
        })->values();
        return response()->json(['date' => $date, 'items' => $items])->header('Cache-Control', 'private, no-store');
    }

    private function punchesByEmployee(array $data, string $date): Collection
    {
        return collect($data['punches'] ?? [])
            ->filter(fn ($punch) => isset($punch['employee_id'], $punch['timestamp']) && str_starts_with($punch['timestamp'], $date . 'T'))
            ->groupBy('employee_id');
    }

    private function punchTimes(Collection $records, Collection $punches): array
    {
        $estimated = $records->contains(fn ($record) => in_array($record['status'], ['Checked in', 'Open session — unverified'], true));
        $effective = $records->first(fn ($record) => array_key_exists('arrival', $record) && array_key_exists('departure', $record));
        if ($effective !== null) {
            return [
                'estimated' => $estimated,
                'arrival' => $effective['arrival'],
                'departure' => $effective['departure'],
            ];
        }

        $timestamps = $punches->pluck('timestamp')->unique()->sort();
        $checkedOut = ! $estimated && $records->contains('status', 'Checked out');

        return [
            'estimated' => $estimated,
            'arrival' => $timestamps->first(),
            'departure' => $checkedOut && $timestamps->count() > 1 ? $timestamps->last() : null,
        ];
    }

    private function unavailable()
    {
        return response()->json(['message' => 'Attendance service unavailable. Retrying automatically.'], 502)->header('Cache-Control', 'no-store');
    }
}
