<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use App\Models\User;
use App\Services\WorkspaceMail;
use App\Support\UserRemoval;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Display the user's profile form.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('Profile/Edit', [
            'status' => session('status'),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request)
    {
        $user = $request->user();
        $data = $request->validated();
        $request->validate(['email_code' => ['nullable', 'string', 'regex:/^[0-9]{6}$/']]);
        $key = 'profile-email:'.$user->id;
        return Cache::lock($key.':lock', 10)->block(3, function () use ($request, $user, $data, $key) {
            $user->refresh();
            $emailChanged = isset($data['email']) && $data['email'] !== $user->email;
            if ($emailChanged) {
                $pending = Cache::get($key);
                if (!$pending || $pending['email'] !== $data['email'] || $pending['current'] !== $user->email || $pending['attempts'] >= 5) {
                    throw ValidationException::withMessages(['email_code' => 'Request a verification code for this email change.']);
                }
                $pending['attempts']++;
                Cache::put($key, $pending, max(1, $pending['expires'] - time()));
                if ($pending['expires'] <= time() || !Hash::check((string) $request->input('email_code'), $pending['hash'])) {
                    throw ValidationException::withMessages(['email_code' => 'Invalid or expired verification code.']);
                }
            }
            $user->forceFill($data);
            if ($emailChanged) $user->email_verified_at = null;
            $user->save();
            if ($emailChanged) Cache::forget($key);
            return $request->expectsJson() ? response()->json(['ok' => true]) : Redirect::route('profile.edit');
        });
    }

    public function emailCode(Request $request)
    {
        $user = $request->user();
        if (is_string($request->input('email'))) $request->merge(['email' => strtolower(trim($request->input('email')))]);
        $data = $request->validate(['email' => ['required', 'email', 'max:255', \Illuminate\Validation\Rule::unique('users')->ignore($user->id)]]);
        $key = 'profile-email:'.$user->id;
        return Cache::lock($key.':lock', 30)->block(3, function () use ($user, $data, $key) {
            $user->refresh();
            $code = (string) random_int(100000, 999999);
            try {
                WorkspaceMail::send($user->email, 'Confirm your Viola email change', 'Your code is '.$code.'. Use it to change your Viola email to '.$data['email'].'. It expires in 10 minutes.');
            } catch (\Throwable $error) {
                report($error);
                return response()->json(['message' => 'The verification email could not be sent. Please try again later.'], 503);
            }
            Cache::put($key, ['email' => $data['email'], 'current' => $user->email, 'hash' => Hash::make($code), 'attempts' => 0, 'expires' => time() + 600], 600);
            return response()->json(['ok' => true]);
        });

    }

    public function removeAvatar(Request $request)
    {
        // Detach the image; retain the stored file so removal is recoverable.
        $user = $request->user();
        $user->avatar = null;
        $user->save();
        return response()->json(['ok' => true]);
    }

    public function updateAvatar(Request $request)
    {
        $validated = $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:51200'],
        ]);

        $user = $request->user();
        $oldAvatar = $user->avatar;
        $path = $validated['avatar']->storePublicly('avatars', 'public');
        abort_unless($path, 500, 'Could not save profile photo.');
        try {
            $user->avatar = $path;
            $user->save();
        } catch (\Throwable $error) {
            Storage::disk('public')->delete($path);
            throw $error;
        }

        if ($oldAvatar && str_starts_with($oldAvatar, 'avatars/')) {
            Storage::disk('public')->delete($oldAvatar);
        }

        if ($request->expectsJson()) return response()->json(['ok' => true]);
        return Redirect::route('profile.edit');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        if (!$request->user()->isSuperAdmin()) {
            abort(403, 'Unauthorized action: Only super admins can delete accounts.');
        }

        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();
        $heir = User::where('is_active', true)->whereKeyNot($user->id)->whereHas('roles', fn ($roles) => $roles->where('slug', 'super-admin'))->first();

        Auth::logout();

        UserRemoval::run($user, $heir);

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Redirect::to('/');
    }
}
