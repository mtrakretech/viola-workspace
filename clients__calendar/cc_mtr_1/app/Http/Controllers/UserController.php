<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\User;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class UserController extends Controller
{
    public function index(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $users = User::with(['roles', 'client:id,name,is_active', 'workspaceClientAssignments:id,name'])
            ->orderBy('name')
            ->get();

        return Inertia::render('Users/Index', [
            'users' => $users,
            'roles' => Role::orderBy('name')->get(),
            'clients' => Client::where('is_active', true)
                ->select('id', 'name', 'main_logo_path')
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $validated = $this->validateUserPayload($request);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'email_verified_at' => now(),
            'password' => bcrypt($validated['password']),
            'is_active' => $validated['is_active'] ?? true,
            'client_id' => $validated['client_id'] ?? null,
            'telegram_usernames' => $validated['telegram_usernames'] ?? [],
            'attendance_employee_id' => $validated['attendance_employee_id'] ?? null,
        ]);

        if (!empty($validated['avatar'])) {
            $user->avatar = $validated['avatar']->storePublicly('avatars', 'public');
            $user->save();
        }

        if (!empty($validated['roles'])) {
            $user->roles()->sync($validated['roles']);
        }
        $user->workspaceClientAssignments()->sync($validated['assigned_client_ids'] ?? []);

        return back()->with('success', 'User created successfully.');
    }

    public function update(Request $request, User $user)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $validated = $this->validateUserPayload($request, $user);

        $avatar = $validated['avatar'] ?? null;
        $updateData = collect($validated)->except(['password', 'roles', 'avatar', 'assigned_client_ids'])->toArray();

        if (!empty($validated['password'])) {
            $updateData['password'] = bcrypt($validated['password']);
        }

        if (array_key_exists('email', $validated) && $validated['email'] !== $user->email) {
            $updateData['email_verified_at'] = now();
        }

        if (!empty($updateData['is_active'])) { $user->signup_pending = false; $user->save(); }
        $user->update($updateData);

        if ($avatar) {
            $oldAvatar = $user->avatar;
            $user->avatar = $avatar->storePublicly('avatars', 'public');
            $user->save();
            if ($oldAvatar && str_starts_with($oldAvatar, 'avatars/')) {
                Storage::disk('public')->delete($oldAvatar);
            }
        }

        if (array_key_exists('roles', $validated)) {
            $user->roles()->sync($validated['roles'] ?? []);
        }
        if (array_key_exists('assigned_client_ids', $validated)) $user->workspaceClientAssignments()->sync($validated['assigned_client_ids']);

        return back()->with('success', 'User updated successfully.');
    }

    public function destroy(Request $request, User $user)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        if ($user->isSuperAdmin()) {
            return back()->withErrors(['error' => 'Cannot delete super admin.']);
        }

        $user->delete();

        return back()->with('success', 'User deleted successfully.');
    }

    private function validateUserPayload(Request $request, ?User $user = null): array
    {
        if ($request->exists('client_id')) $request->merge([
            'client_id' => $request->filled('client_id') ? (int) $request->input('client_id') : null,
        ]);

        if ($request->exists('attendance_employee_id')) {
            $employeeId = $request->input('attendance_employee_id');
            $employeeId = $employeeId === '' ? null : $employeeId;
            abort_unless($request->user()->isSuperAdmin() || $employeeId === $user?->attendance_employee_id, 403);
            $request->merge(['attendance_employee_id' => $employeeId]);
        }

        $validated = $request->validate([
            'name' => [$user ? 'sometimes' : 'required', 'string', 'max:255'],
            'email' => [
                $user ? 'sometimes' : 'required',
                'email',
                Rule::unique('users', 'email')->ignore($user?->id),
            ],
            'password' => [$user ? 'nullable' : 'required', 'string', 'min:6'],
            'is_active' => 'boolean',
            'roles' => 'nullable|array',
            'roles.*' => 'exists:roles,id',
            'assigned_client_ids' => 'sometimes|array|max:100',
            'assigned_client_ids.*' => ['integer', 'distinct', Rule::exists('clients', 'id')->where('is_active', true)],
            'client_id' => [
                'nullable',
                Rule::exists('clients', 'id')->where(fn ($query) => $query->where('is_active', true)),
            ],
            'telegram_usernames' => 'sometimes|array|max:10',
            'telegram_usernames.*' => ['string', 'regex:/^@[A-Za-z][A-Za-z0-9_]{4,31}$/', 'distinct'],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'attendance_employee_id' => ['sometimes', 'nullable', 'string', 'max:100', Rule::unique('users', 'attendance_employee_id')->ignore($user?->id)],
        ]);

        if (isset($validated['attendance_employee_id']) && $validated['attendance_employee_id'] !== $user?->attendance_employee_id) {
            try {
                $attendance = app(\App\Services\Attendance::class)->fetch();
            } catch (\Throwable $e) {
                throw ValidationException::withMessages(['attendance_employee_id' => 'Attendance service unavailable. The link was not changed. Try again.']);
            }
            if (!collect($attendance['employees'])->contains(fn ($employee) => $employee['employee_id'] === $validated['attendance_employee_id'])) {
                throw ValidationException::withMessages(['attendance_employee_id' => 'Select an existing attendance employee.']);
            }
        }

        $roleIds = array_key_exists('roles', $validated)
            ? ($validated['roles'] ?? [])
            : ($user?->roles()->pluck('roles.id')->all() ?? []);

        $selectedRoles = empty($roleIds)
            ? collect()
            : Role::whereIn('id', $roleIds)->get(['id', 'slug']);

        $hasClientRole = $selectedRoles->contains(fn (Role $role) => $role->slug === 'client');
        $hasProductionRole = $selectedRoles->contains(fn (Role $role) => $role->slug === 'production-team');
        if ($hasProductionRole && $selectedRoles->count() > 1) {
            throw ValidationException::withMessages(['roles' => 'Production Team is an exclusive role and cannot be combined with other roles.']);
        }
        $linkedClientId = array_key_exists('client_id', $validated)
            ? $validated['client_id']
            : $user?->client_id;

        if ($hasClientRole && $selectedRoles->count() > 1) {
            throw ValidationException::withMessages([
                'roles' => 'Client accounts cannot be combined with staff roles.',
            ]);
        }

        $assignedClients = $validated['assigned_client_ids'] ?? $user?->workspaceClientAssignments()->pluck('clients.id')->all() ?? [];
        if ($hasClientRole && !$linkedClientId && !$assignedClients && ($validated['is_active'] ?? $user?->is_active ?? true)) {
            throw ValidationException::withMessages([
                'client_id' => 'Client accounts must be linked to an active client.',
            ]);
        }

        $validated['client_id'] = $hasClientRole ? $linkedClientId : null;

        $attendanceId = array_key_exists('attendance_employee_id', $validated) ? $validated['attendance_employee_id'] : $user?->attendance_employee_id;
        if ($hasClientRole && $attendanceId !== null) {
            throw ValidationException::withMessages(['attendance_employee_id' => 'Client accounts cannot be linked to attendance employees. Unlink attendance first.']);
        }

        return $validated;
    }
}
