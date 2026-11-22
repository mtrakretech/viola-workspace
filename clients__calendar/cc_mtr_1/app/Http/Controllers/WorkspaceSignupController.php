<?php
namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class WorkspaceSignupController extends Controller
{
    public function start(Request $request)
    {
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        $data = $request->validate(["name" => "required|string|max:255", "email" => "required|email|max:255|unique:users,email", "password" => ["required", "string", "confirmed"]]);

        $code = (string) random_int(1000, 9999);
        $key = "signup:".hash("sha256", $request->session()->getId());
        $data["email"] = strtolower(trim($data["email"]));
        $data["password"] = Hash::make($data["password"]);
        unset($data["password_confirmation"]);
        $data["code"] = Hash::make($code);
        $data["expires"] = time() + 600;
        $data["attempts"] = 0;
        Cache::put($key, $data, 600);
        try {
            \App\Services\WorkspaceMail::code($data["email"], $data["name"], $code);
        } catch (\Throwable $e) {
            Cache::forget($key);
            report($e);
            return response()->json(["message" => "Verification email could not be sent. Please try again later."], 503);
        }
        return response()->json(["message" => "Check your email for a verification code."]);
    }

    public function verify(Request $request)
    {
        $request->validate(["code" => "required|digits:4", "avatar" => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:51200']]);
        $key = "signup:".hash("sha256", $request->session()->getId());
        return Cache::lock($key.":lock", 10)->block(3, function () use ($request, $key) {
            $data = Cache::get($key);
            abort_unless($data && $data["attempts"] < 5 && $data["expires"] > time(), 422, "Code expired. Start signup again.");
            if (!Hash::check($request->code, $data["code"])) {
                $data["attempts"]++;
                Cache::put($key, $data, max(1, $data["expires"] - time()));
                abort(422, "Invalid verification code.");
            }
            $user = new User;
            $user->name = $data["name"];
            $user->email = $data["email"];
            $user->password = $data["password"];
            $avatar = $request->file('avatar')->storePublicly('avatars', 'public');
            if (!$avatar) throw new \RuntimeException('Could not save the profile photo.');
            $user->avatar = $avatar;
            $user->email_verified_at = now();
            $user->is_active = false; $user->signup_pending = true;
            $user->save();
            $settings = \App\Services\WorkspaceMail::settings();
            $role = \App\Models\Role::firstOrCreate(['slug' => 'client'], ['name' => 'Client', 'description' => 'Business owner']);
            $user->roles()->sync([$role->id]);
            $admins = User::where('is_active', true)->whereHas('roles', fn ($query) => $query->where('slug', 'super-admin'))->pluck('id');
            if ($admins->isNotEmpty()) {
                $now = now();
                $notice = \Illuminate\Support\Facades\DB::table('workspace_announcements')->insertGetId([
                    'created_by' => $user->id, 'title' => 'Account awaiting approval',
                    'body' => $user->name.' verified their email. Review their account in Workspace Users.',
                    'action_url' => '/?approvals=1', 'audience' => 'task-update', 'sound' => 'chime',
                    'recipient_count' => $admins->count(), 'created_at' => $now, 'updated_at' => $now,
                ]);
                foreach ($admins as $adminId) {
                    \Illuminate\Support\Facades\DB::table('workspace_announcement_recipients')->insert([
                        'announcement_id' => $notice, 'user_id' => $adminId, 'delivered_at' => $now,
                        'created_at' => $now, 'updated_at' => $now,
                    ]);
                }
                foreach (\Illuminate\Support\Facades\DB::table('workspace_push_subscriptions')->whereIn('user_id', $admins)->get(['id', 'user_id']) as $device) {
                    \App\Jobs\DeliverWorkspaceWebPush::dispatch($device->id, $device->user_id, $notice)->afterCommit();
                }
            }
            $recipients = array_filter(array_map('trim', explode(',', $settings['notify'] ?? '')));
            if (!$recipients) $recipients = User::where('is_active', true)->whereHas('roles', fn($q) => $q->where('slug', 'super-admin'))->pluck('email')->all();
            foreach ($recipients as $recipient) {
                try { \App\Services\WorkspaceMail::send($recipient, 'Viola account awaiting approval', $user->name.' ('.$user->email.') verified their email. Review the inactive account in Workspace Users.'); }
                catch (\Throwable $e) { report($e); }
            }
            $request->session()->regenerate();
            $request->session()->put('workspace_pending_user', $user->id);
            Cache::forget($key);
            return response()->json(["message" => "Email verified. An administrator must approve your account before you can sign in."]);
        });
    }
}
