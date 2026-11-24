<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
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
        $key = 'profile-email:'.$user->id;
        return \Illuminate\Support\Facades\Cache::lock($key.':lock', 10)->block(3, function () use ($request, $user, $data, $key) {
            if (isset($data['email']) && $data['email'] !== $user->email) {
                $pending = \Illuminate\Support\Facades\Cache::get($key);
                abort_unless($pending && $pending['email'] === $data['email'] && $pending['current'] === $user->email && $pending['attempts'] < 5, 422, 'Request a verification code for this email change.');
                $pending['attempts']++;
                \Illuminate\Support\Facades\Cache::put($key, $pending, max(1, $pending['expires'] - time()));
                abort_unless($pending['expires'] > time() && \Illuminate\Support\Facades\Hash::check((string) $request->input('email_code'), $pending['hash']), 422, 'Invalid or expired verification code.');
                \Illuminate\Support\Facades\Cache::forget($key);
            }
            $user->forceFill($data)->save();
            return $request->expectsJson() ? response()->json(['ok' => true]) : Redirect::route('profile.edit');
        });
    }

    public function emailCode(Request $request)
    {
        $user = $request->user();
        $data = $request->validate(['email' => ['required', 'email', 'max:255', \Illuminate\Validation\Rule::unique('users')->ignore($user->id)]]);
        $key = 'profile-email:'.$user->id;
        return \Illuminate\Support\Facades\Cache::lock($key.':lock', 10)->block(3, function () use ($user, $data, $key) {
            $code = (string) random_int(100000, 999999);
            \App\Services\WorkspaceMail::send($user->email, 'Confirm your Viola email change', 'Your code is '.$code.'. Use it to change your Viola email to '.$data['email'].'. It expires in 10 minutes.');
            \Illuminate\Support\Facades\Cache::put($key, ['email' => $data['email'], 'current' => $user->email, 'hash' => \Illuminate\Support\Facades\Hash::make($code), 'attempts' => 0, 'expires' => time() + 600], 600);
            return response()->json(['ok' => true]);
        });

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

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Redirect::to('/');
    }
}
