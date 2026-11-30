<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class WorkspaceAttendanceRequestController extends Controller
{
    private function reviewer(Request $request): bool
    {
        $user = $request->user();
        abort_unless($user->is_active && !$user->isClient(), 403);
        $reviewer = $user->isSuperAdmin() || $user->hasRole('manager');
        abort_unless($reviewer || $user->hasPermission('workspace-attendance'), 403);
        return $reviewer;
    }

    public function index(Request $request)
    {
        $reviewer = $this->reviewer($request);
        $query = DB::table('workspace_attendance_requests as r')->join('users as u', 'u.id', '=', 'r.user_id');
        if (!$reviewer) $query->where('r.user_id', $request->user()->id);
        return response()->json([
            'reviewer' => $reviewer,
            'items' => $query->orderByRaw("CASE WHEN r.status IN ('pending', 'recording') THEN 0 ELSE 1 END")
                ->orderByDesc('r.created_at')->paginate(30, ['r.id', 'r.user_id', 'u.name', 'r.kind', 'r.status', 'r.start_date', 'r.end_date', 'r.punch_at']),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request)
    {
        $this->reviewer($request);
        $data = $request->validate([
            'kind' => ['required', Rule::in(['hours', 'time_off', 'check_in', 'check_out'])],
            'start_date' => ['required', 'date_format:Y-m-d'],
            'end_date' => ['exclude_unless:kind,time_off', 'required', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'time' => ['exclude_unless:kind,check_in,check_out', 'required', 'date_format:H:i'],
            'body' => ['required', 'string', 'max:2000'],
        ]);
        $user = $request->user();
        $punch = isset($data['time']) ? $data['start_date'].'T'.$data['time'].':00' : null;
        if ($punch && (!$user->attendance_employee_id || $punch > now('Asia/Baghdad')->format('Y-m-d\TH:i:s'))) {
            abort(422, 'A linked attendance account and a time in the past are required.');
        }
        $id = (string) Str::uuid();
        DB::transaction(function () use ($id, $user, $data, $punch) {
            DB::table('workspace_attendance_requests')->insert([
                'id' => $id, 'user_id' => $user->id, 'kind' => $data['kind'],
                'start_date' => $data['start_date'], 'end_date' => $data['end_date'] ?? null,
                'punch_at' => $punch, 'employee_id' => $punch ? $user->attendance_employee_id : null,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            $this->addMessage($id, $user->id, $data['body']);
        });
        return response()->json(['id' => $id], 201);
    }

    private function find(Request $request, string $id, bool $reviewer): object
    {
        $item = DB::table('workspace_attendance_requests')->where('id', $id)->first();
        abort_unless($item && ($reviewer || (int) $item->user_id === (int) $request->user()->id), 404);
        return $item;
    }

    public function messages(Request $request, string $id)
    {
        $item = $this->find($request, $id, $this->reviewer($request));
        return response()->json([
            'status' => $item->status,
            'messages' => DB::table('workspace_attendance_messages as m')->join('users as u', 'u.id', '=', 'm.user_id')
                ->where('m.request_id', $id)->orderBy('m.id')->get(['m.id', 'm.body', 'u.name']),
        ])->header('Cache-Control', 'private, no-store');
    }

    private function addMessage(string $id, int $user, string $body): void
    {
        DB::table('workspace_attendance_messages')->insert(['request_id' => $id, 'user_id' => $user, 'body' => $body, 'created_at' => now()]);
    }

    public function reply(Request $request, string $id)
    {
        $this->find($request, $id, $this->reviewer($request));
        $data = $request->validate(['body' => ['required', 'string', 'max:2000']]);
        $this->addMessage($id, $request->user()->id, $data['body']);
        return response()->json(['saved' => true], 201);
    }

    public function decide(Request $request, string $id)
    {
        abort_unless($this->reviewer($request), 403);
        $item = $this->find($request, $id, true);
        abort_if((int) $item->user_id === (int) $request->user()->id, 403);
        $data = $request->validate(['decision' => ['required', Rule::in(['approved', 'declined'])]]);
        $decision = $data['decision'];
        $row = DB::table('workspace_attendance_requests')->where('id', $id);
        if ($decision === 'approved' && $item->punch_at) {
            $token = config('services.attendance.punch_token');
            abort_unless($token, 503, 'Attendance punch recording is unavailable.');
            if ($item->status === 'pending') {
                abort_unless((clone $row)->where('status', 'pending')->update(['status' => 'recording', 'reviewer_id' => $request->user()->id, 'updated_at' => now()]), 409);
            } else {
                abort_unless($item->status === 'recording', 409);
            }
            try {
                $response = Http::acceptJson()->withToken($token)->connectTimeout(3)->timeout(8)
                    ->post('https://atten.mtrsoft.work/api/v1/workspace-punches', [
                        'request_id' => $id, 'employee_id' => $item->employee_id,
                        'kind' => $item->kind, 'timestamp' => $item->punch_at,
                    ]);
            } catch (\Illuminate\Http\Client\ConnectionException) {
                abort(502, 'Punch recording could not be confirmed. Retry approval.');
            }
            if ($response->status() === 409) {
                abort(409, $response->json('error') ?: 'Attendance service rejected this punch.');
            }
            abort_unless($response->ok() && $response->json('recorded') === true, 502, 'Punch recording could not be confirmed. Retry approval.');
            (clone $row)->where('status', 'recording')->update(['status' => 'approved', 'updated_at' => now()]);
        } else {
            abort_unless((clone $row)->where('status', 'pending')->update([
                'status' => $decision, 'reviewer_id' => $request->user()->id, 'updated_at' => now(),
            ]), 409, 'This request has already been reviewed.');
        }
        return response()->json(['status' => $decision]);
    }
}
