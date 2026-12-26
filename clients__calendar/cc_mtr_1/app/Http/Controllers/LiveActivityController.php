<?php

namespace App\Http\Controllers;

use App\Support\{AndroidReminders, LiveActivities};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

class LiveActivityController extends Controller
{
    /** The iPhone app reports, for the signed-in person, that it can show reminders. The answer says which ones may stay. */
    public function device(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        // "local" (iOS 16.2 to 17.1): not a push token but a number the app made for this phone; "shown" is what is on it now.
        $data = $request->validate(['token' => ['required', 'string', 'regex:/^[0-9a-fA-F]{64,400}$/D'], 'before' => ['nullable', 'string', 'regex:/^[0-9a-fA-F]{64,400}$/D'], 'local' => ['sometimes', 'boolean'], 'shown' => ['sometimes', 'array', 'max:20'], 'shown.*' => ['string', 'regex:/^\d{1,18}$/D']]);
        $token = strtolower($data['token']);
        $local = (bool) ($data['local'] ?? false);
        $hash = hash('sha256', $token);
        $device = DB::table('live_activity_devices')->where('token_hash', $hash)->first();
        if (!$device || $device->user_id !== $user->id) {
            DB::table('live_activity_devices')->upsert([['token_hash' => $hash, 'user_id' => $user->id, 'token' => Crypt::encryptString($token), 'local' => $local, 'created_at' => now(), 'updated_at' => now()]], ['token_hash'], ['user_id', 'updated_at']);
            $device = DB::table('live_activity_devices')->where('token_hash', $hash)->first();
        }
        // iOS replaces the token now and then: the old one of this same phone must not stay.
        // The session knows it, and from build 24 the phone also says it, because a new sign-in starts a new session.
        $before = $request->session()->get('live_activity_device');
        $same = array_diff(array_filter([$before, ($data['before'] ?? null) ? DB::table('live_activity_devices')->where('token_hash', hash('sha256', strtolower($data['before'])))->value('id') : null]), [$device->id]);
        if ($same) {
            DB::table('live_activity_devices')->whereIn('id', $same)->delete();   // also when someone else was signed in on this phone before
            DB::table('live_activities')->whereIn('device_id', $same)->where('user_id', $user->id)->update(['device_id' => $device->id]);
        }
        if ($before !== $device->id) {
            $request->session()->put('live_activity_device', $device->id);
        }
        $start = $local || array_key_exists('shown', $data) ? LiveActivities::local($device, $data['shown'] ?? []) : null;
        return response()->json(($start === null ? [] : ['start' => $start]) + ['keep' => LiveActivities::keep($device->id, $user->id)])->header('Cache-Control', 'no-store, private');
    }

    /** iOS wakes the app in the background to hand over the token for one activity. Nobody is signed in there; the ticket is the proof. */
    public function ticket(Request $request)
    {
        $data = $request->validate(['ticket' => ['required', 'string', 'max:100'], 'token' => ['required', 'string', 'regex:/^[0-9a-fA-F]{64,400}$/D']]);
        abort_unless(LiveActivities::storeToken($data['ticket'], strtolower($data['token'])), 404);
        return response()->json(['ok' => true]);
    }

    /** The Android app (from version 1.0.14) reports the same, and gets the whole list to show at once. */
    public function android(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active, 403);
        $data = $request->validate(['token' => ['required', 'string', 'regex:/^[A-Za-z0-9_:\-]{100,4096}$/D']]);
        $hash = hash('sha256', $data['token']);
        $device = DB::table('android_reminder_devices')->where('token_hash', $hash)->first();
        if (!$device || $device->user_id !== $user->id) {
            DB::table('android_reminder_devices')->upsert([['token_hash' => $hash, 'user_id' => $user->id, 'token' => Crypt::encryptString($data['token']), 'shown' => null, 'created_at' => now(), 'updated_at' => now()]], ['token_hash'], ['user_id', 'shown', 'updated_at']);
            $device = DB::table('android_reminder_devices')->where('token_hash', $hash)->first();
        }
        $before = $request->session()->get('android_reminder_device');
        if ($before !== $device->id) {
            // Firebase gave this same phone a new token.
            if ($before) DB::table('android_reminder_devices')->where('id', $before)->delete();
            $request->session()->put('android_reminder_device', $device->id);
        }
        return response()->json(AndroidReminders::open($device))->header('Cache-Control', 'no-store, private');
    }

    /** Signing out: this phone shows no reminders of this person any more. */
    public static function forget(Request $request): void
    {
        if ($request->user() && ($device = $request->session()->get('live_activity_device'))) {
            DB::table('live_activity_devices')->where('id', $device)->where('user_id', $request->user()->id)->delete();
        }
        if ($request->user() && ($device = $request->session()->get('android_reminder_device'))) {
            DB::table('android_reminder_devices')->where('id', $device)->where('user_id', $request->user()->id)->delete();
        }
    }
}
