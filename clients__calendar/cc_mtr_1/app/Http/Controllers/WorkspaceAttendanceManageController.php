<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class WorkspaceAttendanceManageController extends Controller
{
    public function index(Request $request)
    {
        if ($this->sandbox()) return $this->sandboxReply($request);
        $client = $this->client($request);
        $filters = $request->validate(['date' => ['sometimes', 'date_format:Y-m-d']]);

        try {
            return $this->reply($client->get($this->url(), $filters));
        } catch (ConnectionException) {
            return $this->unavailable();
        }
    }

    public function store(Request $request, string $operation)
    {
        if ($this->sandbox()) return $this->sandboxReply($request, $operation);
        $client = $this->client($request, in_array($operation, ['import', 'sync'], true));
        $url = $this->url() . '?operation=' . $operation;

        try {
            if ($operation === 'import') {
                $request->validate(['file' => ['required', 'file', 'max:7812']]);
                $file = $request->file('file');
                abort_unless(in_array(strtolower($file->getClientOriginalExtension()), ['csv', 'tsv', 'xls', 'xlsx'], true), 422, 'Unsupported file type.');
                return $this->reply($client->timeout(40)->withBody($file->get(), 'application/octet-stream')->post($url));
            }

            abort_if(strlen($request->getContent()) > 20000, 413);
            return $this->reply($client->post($url, $request->json()->all()));
        } catch (ConnectionException) {
            return $this->unavailable();
        }
    }

    private function sandbox(): bool
    {
        return app()->environment('local') && config('services.attendance.sandbox') === true;
    }

    private function sandboxReply(Request $request, ?string $operation = null)
    {
        $user = $request->user();
        abort_unless($user && $user->is_active && ($user->isSuperAdmin() || $user->hasRole('manager')), 403);
        if (in_array($operation, ['sync', 'import'], true)) {
            abort_unless($user->isSuperAdmin(), 403);
            return response()->json(['message' => 'Import and device sync are disabled in the local sandbox.'], 422);
        }
        $date = $request->validate(['date' => ['sometimes', 'date_format:Y-m-d']])['date'] ?? now('Asia/Baghdad')->toDateString();
        $data = $request->session()->get('attendance_sandbox', ['corrections' => [], 'statuses' => []]);
        if ($operation === 'correction' || $operation === 'status') {
            abort_if($request->has('action'), 422, 'Editing and cancellation are not supported in this form-testing sandbox.');
            $values = $request->validate([
                'employee_id' => ['required', 'in:sandbox-1,sandbox-2'],
                'start' => ['required', 'date_format:Y-m-d'],
                'end' => ['required', 'date_format:Y-m-d', 'after_or_equal:start'],
                'kind' => ['required_if:operation,correction', 'sometimes', 'string', 'max:80'],
                'reason' => ['sometimes', 'string', 'max:500'],
                'type' => ['sometimes', 'string', 'max:80'],
                'minutes' => ['nullable', 'integer', 'between:0,1440'],
                'check_in' => ['sometimes', 'string', 'max:8'],
                'check_out' => ['sometimes', 'string', 'max:8'],
            ]);
            $key = $operation === 'correction' ? 'corrections' : 'statuses';
            $values += ['id' => count($data[$key]) + 1, 'kind' => 'times', 'check_in' => '', 'check_out' => '', 'reason' => 'Sandbox entry', 'type' => 'Sample leave', 'minutes' => 480];
            $data[$key][] = $values;
            $request->session()->put('attendance_sandbox', $data);
        } elseif ($operation !== null) abort(404);
        return response()->json($data + [
            'sandbox' => true,
            'employees' => [['employee_id' => 'sandbox-1', 'name' => 'Sandbox employee A'], ['employee_id' => 'sandbox-2', 'name' => 'Sandbox employee B']],
            'records' => [['employee_id' => 'sandbox-1', 'arrival' => $date.'T10:00:00', 'departure' => $date.'T18:00:00', 'seconds' => 28800, 'status' => 'Sample data']],
            'sync' => ['state' => 'Disabled — local sandbox'],
        ])->header('Cache-Control', 'private, no-store');
    }

    private function client(Request $request, bool $superAdminOnly = false)
    {
        $user = $request->user();
        abort_unless($user && $user->is_active && ($user->isSuperAdmin() || (!$superAdminOnly && $user->hasRole('manager'))), 403);
        $token = config('services.attendance.management_token');
        abort_unless(is_string($token) && preg_match('/^[a-f0-9]{64}$/D', $token), 503, 'Attendance management is unavailable.');

        return Http::acceptJson()->withToken($token)->withHeaders([
            'X-Workspace-Attendance-Role' => $user->isSuperAdmin() ? 'super-admin' : 'manager',
        ])->connectTimeout(3)->timeout(12)->withoutRedirecting();
    }

    private function url(): string
    {
        return 'https://atten.mtrsoft.work/api/v1/workspace-management';
    }

    private function reply(\Illuminate\Http\Client\Response $upstream)
    {
        $payload = $upstream->json();
        if ($upstream->successful() && is_array($payload)) {
            return response()->json($payload, $upstream->status())->header('Cache-Control', 'private, no-store');
        }
        if (in_array($upstream->status(), [400, 409, 413], true)) {
            return response()->json(['message' => $payload['error'] ?? 'Attendance could not apply this change.'], $upstream->status())
                ->header('Cache-Control', 'private, no-store');
        }

        return $this->unavailable();
    }

    private function unavailable()
    {
        return response()->json(['message' => 'Attendance management is temporarily unavailable.'], 502)->header('Cache-Control', 'private, no-store');
    }
}
