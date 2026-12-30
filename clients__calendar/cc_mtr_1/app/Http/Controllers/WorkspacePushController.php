<?php

namespace App\Http\Controllers;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Services\WorkspaceWebPush;
use App\Support\PushDevices;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WorkspacePushController extends Controller
{
    public function config()
    {
        return response()->json(['publicKey' => DB::table('workspace_push_keys')->where('id', 1)->value('public_key')])
            ->header('Cache-Control', 'no-store');
    }

    public function subscribe(Request $request)
    {
        abort_unless(DB::table('workspace_push_keys')->where('id', 1)->exists(), 503, 'Device alerts are not configured for this workspace.');
        $data = $request->validate([
            'replace_device' => ['sometimes', 'boolean'],
            'endpoint' => ['required', 'string', 'max:2048'],
            'keys' => ['required', 'array:p256dh,auth'],
            'keys.p256dh' => ['required', 'regex:/^[A-Za-z0-9_-]{87}$/D'],
            'keys.auth' => ['required', 'regex:/^[A-Za-z0-9_-]{22}$/D'],
        ]);
        if (!WorkspaceWebPush::supportsEndpoint($data['endpoint'])) {
            throw ValidationException::withMessages(['endpoint' => 'This browser uses an unsupported push service.']);
        }

        if ($source = PushDevices::source($request->userAgent())) $data['source'] = $source;
        $hash = hash('sha256', $data['endpoint']);
        $userId = $request->user()->id;
        DB::transaction(function () use ($data, $hash, $userId) {
            $encrypted = Crypt::encryptString(json_encode($data, JSON_THROW_ON_ERROR));
            DB::table('workspace_push_subscriptions')->insertOrIgnore([
                'user_id' => $userId, 'endpoint_hash' => $hash, 'subscription' => $encrypted,
                'created_at' => now(), 'updated_at' => now(),
            ]);
            $device = DB::table('workspace_push_subscriptions')->where('endpoint_hash', $hash)->lockForUpdate()->first();
            if ($device && (int) $device->user_id !== (int) $userId && !empty($data['replace_device'])) {
                $previous = json_decode(Crypt::decryptString($device->subscription), true);
                abort_unless(($previous['keys'] ?? null) === $data['keys'], 409, 'Subscription keys do not match this device.');
                DB::table('workspace_push_subscriptions')->where('id', $device->id)->update(['user_id' => $userId]);
                $device->user_id = $userId;
            }
            abort_unless($device && (int) $device->user_id === (int) $userId, 409, 'This browser subscription belongs to another workspace account.');
            DB::table('workspace_push_subscriptions')->where('id', $device->id)
                ->update(['subscription' => $encrypted, 'updated_at' => now()]);
        });
        return response()->json(['ok' => true]);
    }

    public function status(Request $request)
    {
        $device = $this->device($request)->first();
        // An address from before sources were kept learns its own at the next visit.
        if ($device && ($source = PushDevices::source($request->userAgent()))) {
            $saved = json_decode(Crypt::decryptString($device->subscription), true, flags: JSON_THROW_ON_ERROR);
            if (($saved['source'] ?? null) !== $source) {
                DB::table('workspace_push_subscriptions')->where('id', $device->id)->where('subscription', $device->subscription)
                    ->update(['subscription' => Crypt::encryptString(json_encode(['source' => $source] + $saved, JSON_THROW_ON_ERROR))]);
            }
        }
        return response()->json(['subscribed' => (bool) $device])->header('Cache-Control', 'no-store');
    }

    public function unsubscribe(Request $request)
    {
        $this->device($request)->delete();
        return response()->json(['ok' => true]);
    }

    public function test(Request $request)
    {
        $device = $this->device($request)->first();
        abort_unless($device, 404, 'Enable alerts on this device first.');
        DeliverWorkspaceWebPush::dispatch($device->id, $device->user_id);
        return response()->json(['ok' => true], 202);
    }

    private function device(Request $request)
    {
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:2048']]);
        return DB::table('workspace_push_subscriptions')->where('user_id', $request->user()->id)
            ->where('endpoint_hash', hash('sha256', $data['endpoint']));
    }
}
