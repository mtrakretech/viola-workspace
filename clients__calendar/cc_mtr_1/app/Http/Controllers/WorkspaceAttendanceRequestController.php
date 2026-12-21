<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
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
        abort_unless($reviewer || $user->hasRole('viola-staff') || $user->hasPermission('workspace-attendance'), 403);
        return $reviewer;
    }

    public function chat(Request $request)
    {
        $this->reviewer($request);
        $before = $request->validate(['before' => ['sometimes', 'integer', 'min:1']])['before'] ?? null;
        $messages = DB::table('workspace_attendance_chat as m')->join('users as u', 'u.id', '=', 'm.user_id')
            ->when(app()->environment('local'), fn ($query) => $query->whereNot(fn ($row) => $row->where('m.id', 1)->where('m.user_id', 1)->where('m.created_at', '2026-11-30 16:23:43')->where('m.body', 'hi')))
            ->when($before !== null, fn ($query) => $query->where('m.id', '<', $before))
            ->orderByDesc('m.id')->limit(51)->get(['m.id', 'm.user_id', 'm.body', 'm.created_at', 'u.name', 'u.avatar']);
        $members = $before === null ? User::query()->where('is_active', true)
            ->whereDoesntHave('roles', fn ($query) => $query->where('slug', 'client'))
            ->where(fn ($query) => $query
                ->whereHas('roles', fn ($roles) => $roles->whereIn('slug', ['super-admin', 'manager', 'viola-staff']))
                ->orWhereHas('permissions', fn ($permissions) => $permissions->where('slug', 'workspace-attendance'))
                ->orWhereHas('roles.permissions', fn ($permissions) => $permissions->where('slug', 'workspace-attendance')))
            ->orderBy('name')->get(['id', 'name', 'avatar'])
            ->map(fn (User $user) => ['id' => $user->id, 'name' => $user->name, 'avatar' => $user->avatar_url]) : null;

        return response()->json([
            'members' => $members,
            'messages' => $messages->take(50)->reverse()->values()->map(function ($message) {
                $message->avatar = $message->avatar ? Storage::disk('public')->url($message->avatar) : null;
                return $message;
            }),
            'has_older' => $messages->count() > 50,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function postChat(Request $request)
    {
        $this->reviewer($request);
        $data = $request->validate(['body' => ['required', 'string', 'max:2000']]);
        $id = DB::table('workspace_attendance_chat')->insertGetId([
            'user_id' => $request->user()->id, 'body' => $data['body'], 'created_at' => now(),
        ]);
        return response()->json(['id' => $id], 201);
    }

    public function index(Request $request)
    {
        $reviewer = $this->reviewer($request);
        $query = DB::table('workspace_attendance_requests as r')->join('users as u', 'u.id', '=', 'r.user_id')
            ->leftJoin('users as reviewer', 'reviewer.id', '=', 'r.reviewer_id');
        // Local screenshot fixtures only; preserve real requests and stored records.
        if (app()->environment('local')) {
            $query->where('u.email', '!=', 'attendance-demo-viola-staff@example.invalid')
                ->where('r.id', '!=', '3d52ede9-5cb7-4dc3-8ca2-67addf3ef0b9');
        }
        if (!$reviewer) $query->where('r.user_id', $request->user()->id);
        $disk = Storage::disk('local');
        $items = $query->orderByRaw("CASE WHEN r.status IN ('pending', 'recording') THEN 0 ELSE 1 END")
            ->orderByDesc('r.created_at')->paginate(30, ['r.id', 'r.user_id', 'u.name', 'r.kind', 'r.status', 'r.start_date', 'r.end_date', 'r.punch_at', 'r.created_at', 'r.updated_at as reviewed_at', 'reviewer.name as reviewer_name', 'reviewer.avatar as reviewer_avatar'])
            ->through(function ($item) use ($disk) {
                $path = $this->proofPath($item->id);
                $item->has_photo = $disk->exists($path) && in_array($disk->mimeType($path), ['image/jpeg', 'image/png', 'image/webp'], true);
                $item->approval = $item->status === 'approved' && $item->reviewer_name ? [
                    'name' => $item->reviewer_name,
                    'avatar' => $item->reviewer_avatar ? Storage::disk('public')->url($item->reviewer_avatar) : null,
                    'at' => \Illuminate\Support\Carbon::parse($item->reviewed_at, 'Asia/Baghdad')->toIso8601String(),
                ] : null;
                unset($item->reviewer_name, $item->reviewer_avatar, $item->reviewed_at);
                return $item;
            });
        return response()->json([
            'reviewer' => $reviewer,
            'items' => $items,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request)
    {
        $this->reviewer($request);
        $submittedAt = now('Asia/Baghdad');
        if (!$request->has('start_date')) {
            $request->merge(['start_date' => $submittedAt->toDateString()]);
        }
        $data = $request->validate([
            'kind' => ['required', Rule::in(['hours', 'time_off', 'check_in', 'check_out'])],
            'start_date' => ['required', 'date_format:Y-m-d'],
            'end_date' => ['exclude_unless:kind,time_off', 'required', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'time' => ['exclude_unless:kind,check_in,check_out', 'sometimes', 'required', 'date_format:H:i'],
            'proof' => ['prohibited_if:kind,time_off', 'required_unless:kind,time_off', 'file', 'mimes:jpg,jpeg', 'max:10240'],
            'body' => ['required', 'string', 'max:2000'],
        ]);
        $user = $request->user();
        $punch = in_array($data['kind'], ['check_in', 'check_out'], true)
            ? $data['start_date'].'T'.(isset($data['time']) ? $data['time'].':00' : $submittedAt->format('H:i:s'))
            : null;
        if ($punch && (!$user->attendance_employee_id || $punch > $submittedAt->format('Y-m-d\TH:i:s'))) {
            abort(422, 'A linked attendance account and a time in the past are required.');
        }
        $id = (string) Str::uuid();
        $proofPath = $this->proofPath($id);
        if (isset($data['proof'])) {
            abort_unless(Storage::disk('local')->putFileAs('attendance-proofs', $data['proof'], $id), 500, 'Proof could not be saved.');
        }
        try {
            DB::transaction(function () use ($id, $user, $data, $punch) {
                DB::table('workspace_attendance_requests')->insert([
                    'id' => $id, 'user_id' => $user->id, 'kind' => $data['kind'],
                    'start_date' => $data['start_date'], 'end_date' => $data['end_date'] ?? null,
                    'punch_at' => $punch, 'employee_id' => $punch ? $user->attendance_employee_id : null,
                    'created_at' => now(), 'updated_at' => now(),
                ]);
                $this->addMessage($id, $user->id, $data['body']);
                \App\Services\RoleTaskNotification::send(
                    $user, 'داواکاریی ئامادەبوون 🔔',
                    'سڵاو {name}، داواکارییەکی نوێی ئامادەبوون نێردراوە. تکایە بۆ پەسەندکردن یان ڕەتکردنەوە بیپشکنە.'.\App\Support\DailyStaffNotifications::senderLine($user->name),
                    '/?tool=attendance-requests', ['manager'], 'attendance-request',
                );
            });
        } catch (\Throwable $error) {
            if (isset($data['proof'])) Storage::disk('local')->delete($proofPath);
            throw $error;
        }
        return response()->json(['id' => $id], 201);
    }

    private function find(Request $request, string $id, bool $reviewer): object
    {
        $item = DB::table('workspace_attendance_requests')->where('id', $id)->first();
        abort_unless($item && ($reviewer || (int) $item->user_id === (int) $request->user()->id), 404);
        return $item;
    }

    private function proofPath(string $id): string
    {
        return 'attendance-proofs/' . $id;
    }

    public function proof(Request $request, string $id)
    {
        $this->find($request, $id, $this->reviewer($request));
        $disk = Storage::disk('local');
        $path = $this->proofPath($id);
        abort_unless($disk->exists($path), 404);
        $extension = match ($disk->mimeType($path)) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'application/pdf' => 'pdf',
            default => 'bin',
        };
        $headers = ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff'];
        if ($request->boolean('preview')) {
            abort_unless(in_array($extension, ['jpg', 'png', 'webp'], true), 404);
            return $disk->response($path, 'attendance-proof.' . $extension, $headers);
        }
        return $disk->download($path, 'attendance-proof.' . $extension, $headers);
    }

    public function messages(Request $request, string $id)
    {
        $item = $this->find($request, $id, $this->reviewer($request));
        return response()->json([
            'has_proof' => Storage::disk('local')->exists($this->proofPath($id)),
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
        if ($item->status === $decision || ($item->status === 'conflict' && $decision === 'approved')) {
            return response()->json(['status' => $item->status]);
        }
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
                (clone $row)->where('status', 'recording')->update(['status' => 'conflict', 'updated_at' => now()]);
                return response()->json(['status' => $row->value('status')]);
            }
            abort_unless($response->ok() && $response->json('recorded') === true, 502, 'Punch recording could not be confirmed. Retry approval.');
            \App\Services\Attendance::forget();
            (clone $row)->whereIn('status', ['recording', 'conflict'])->update(['status' => 'approved', 'updated_at' => now()]);
        } else {
            $reviewable = $decision === 'declined' ? ['pending', 'conflict'] : ['pending'];
            abort_unless((clone $row)->whereIn('status', $reviewable)->update([
                'status' => $decision, 'reviewer_id' => $request->user()->id, 'updated_at' => now(),
            ]), 409, 'This request has already been reviewed.');
        }
        return response()->json(['status' => $decision]);
    }
}
