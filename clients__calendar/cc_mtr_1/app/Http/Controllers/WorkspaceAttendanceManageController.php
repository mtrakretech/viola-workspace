<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class WorkspaceAttendanceManageController extends Controller
{
    public function index(Request $request)
    {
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
            \App\Services\Attendance::forget();
            if (is_array($payload['records'] ?? null)) $payload['records'] = \App\Services\Attendance::countOpenDays($payload['records']);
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
