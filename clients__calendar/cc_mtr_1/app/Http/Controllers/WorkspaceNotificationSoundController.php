<?php

namespace App\Http\Controllers;

use App\Models\WorkspaceNotificationSound as Sound;
use App\Services\WorkspaceWebPush;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Super-admin dashboard for the phone apps' notification sound:
 * upload (WAV, converted in the browser), preview, set active, test on your own devices.
 */
class WorkspaceNotificationSoundController extends Controller
{
    private const MAX_BYTES = 3 * 1024 * 1024;
    private const MAX_MS = 29_000;   // iOS plays at most 30 s

    private function admin(Request $request): void
    {
        abort_unless($request->user() && $request->user()->is_active && $request->user()->isSuperAdmin(), 403);
    }

    public function page(Request $request)
    {
        $this->admin($request);
        return response()->view('workspace.notification-sounds')->header('Cache-Control', 'no-store');
    }

    public function index(Request $request)
    {
        $this->admin($request);
        return response()->json([
            'sounds' => Sound::orderByDesc('id')->get()->map->toApi(),
            'default' => 'm4.wav',
        ])->header('Cache-Control', 'no-store');
    }

    /** Diagnostics: one line per phone request in storage/logs/notification-sounds.log */
    private static function log(Request $request, string $what): void
    {
        $ua = substr((string) $request->userAgent(), 0, 160);
        $who = str_contains($ua, 'ViolaWorkspaceApp') ? 'iPhone app' : (str_contains($ua, 'ViolaWorkspaceAndroid') ? 'Android app' : 'browser');
        @file_put_contents(storage_path('logs/notification-sounds.log'),
            now()->toDateTimeString().' '.$who.' '.$what.' ip='.$request->ip().' ua='.$ua."\n", FILE_APPEND | LOCK_EX);
    }

    /** Public: the app reports whether saving the sound on the phone worked. */
    public function installed(Request $request)
    {
        $d = $request->validate(['file' => ['nullable', 'string', 'max:80'], 'ok' => ['required', 'boolean'], 'error' => ['nullable', 'string', 'max:200'], 'where' => ['nullable', 'string', 'max:40']]);
        self::log($request, 'installed file='.($d['file'] ?? '-').' ok='.($d['ok'] ? 'yes' : 'no').' via='.($d['where'] ?? '-').' err='.($d['error'] ?? '-'));
        return response()->json(['ok' => true]);
    }

    /** Public: the phones ask which sound is active and download it. */
    public function active(Request $request)
    {
        self::log($request, 'asked active');
        $s = Sound::active();
        return response()->json($s ? $s->toApi() + ['version' => $s->id] : ['id' => null, 'file' => 'm4.wav', 'version' => 0])
            ->header('Cache-Control', 'public, max-age=60');
    }

    /** Public: the sound file itself (not sensitive). */
    public function file(Request $request, int $id)
    {
        self::log($request, 'downloaded file '.$id);
        $s = Sound::findOrFail($id);
        abort_unless(Storage::disk('local')->exists($s->path), 404);
        return response()->file(Storage::disk('local')->path($s->path), [
            'Content-Type' => 'audio/wav',
            'Cache-Control' => 'public, max-age=31536000, immutable',
            'Content-Disposition' => 'inline; filename="'.$s->fileName().'"',
        ]);
    }

    public function store(Request $request)
    {
        $this->admin($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'sound' => ['required', 'file', 'max:'.(self::MAX_BYTES / 1024)],
        ]);
        $bytes = file_get_contents($data['sound']->getRealPath());
        $info = self::wavInfo($bytes);
        if (!$info) {
            return response()->json(['message' => 'Please upload a PCM WAV file (the dashboard converts MP3/M4A automatically).'], 422);
        }
        if ($info['ms'] > self::MAX_MS) {
            return response()->json(['message' => 'The sound must be shorter than 30 seconds.'], 422);
        }
        $sound = DB::transaction(function () use ($data, $bytes, $info, $request) {
            $s = Sound::create(['name' => trim($data['name']), 'path' => '', 'duration_ms' => $info['ms'],
                'size' => strlen($bytes), 'created_by' => $request->user()->id]);
            $s->path = 'notification-sounds/'.$s->id.'.wav';
            Storage::disk('local')->put($s->path, $bytes);
            $s->save();
            return $s;
        });
        return response()->json(['sound' => $sound->toApi()], 201);
    }

    public function activate(Request $request, int $id)
    {
        $this->admin($request);
        DB::transaction(function () use ($id) {
            Sound::query()->update(['is_active' => false]);
            if ($id > 0) Sound::whereKey($id)->update(['is_active' => true]);
        });
        Sound::forgetActive();
        return response()->json(['ok' => true, 'active' => Sound::active()?->toApi()]);
    }

    public function destroy(Request $request, int $id)
    {
        $this->admin($request);
        $s = Sound::findOrFail($id);
        Storage::disk('local')->delete($s->path);
        $s->delete();
        Sound::forgetActive();
        return response()->json(['ok' => true]);
    }

    /** Sends a test alert with the chosen sound to every phone/browser of the signed-in admin. */
    public function test(Request $request, int $id, WorkspaceWebPush $push)
    {
        $this->admin($request);
        $sound = $id > 0 ? Sound::findOrFail($id) : null;
        $devices = DB::table('workspace_push_subscriptions')->where('user_id', $request->user()->id)->get();
        if ($devices->isEmpty()) {
            return response()->json(['message' => 'No devices have alerts enabled for your account. Open the Viola app and tap Enable alerts first.'], 404);
        }
        $payload = [
            'title' => 'Viola sound test',
            'body' => ($sound ? $sound->name : 'Default sound').' — this is how your alerts will sound.',
            'sound' => $sound ? $sound->fileName() : 'm4.wav',
            'sound_id' => $sound?->id,
            'sound_url' => $sound?->publicUrl(),
        ];
        $results = [];
        foreach ($devices as $d) {
            try {
                $r = $push->send($d, $payload);
                $results[] = ['ok' => $r->isSuccess(), 'reason' => $r->getReason()];
                if ($r->isSubscriptionExpired()) {
                    DB::table('workspace_push_subscriptions')->where('id', $d->id)->delete();
                }
            } catch (\Throwable $e) {
                $results[] = ['ok' => false, 'reason' => 'send failed'];
            }
        }
        return response()->json(['sent' => count(array_filter($results, fn ($r) => $r['ok'])), 'devices' => count($results), 'results' => $results]);
    }

    /** Returns ['ms' => duration] for a PCM WAV, or null. */
    public static function wavInfo(string $b): ?array
    {
        if (strlen($b) < 44 || substr($b, 0, 4) !== 'RIFF' || substr($b, 8, 4) !== 'WAVE') return null;
        $pos = 12; $fmt = null; $dataLen = null;
        while ($pos + 8 <= strlen($b)) {
            $id = substr($b, $pos, 4);
            $len = unpack('V', substr($b, $pos + 4, 4))[1];
            if ($id === 'fmt ') $fmt = unpack('vformat/vchannels/VsampleRate/VbyteRate/vblockAlign/vbits', substr($b, $pos + 8, 16));
            if ($id === 'data') { $dataLen = min($len, strlen($b) - $pos - 8); break; }
            $pos += 8 + $len + ($len % 2);
        }
        if (!$fmt || $dataLen === null || $fmt['format'] !== 1 || !$fmt['byteRate']) return null;
        if (!in_array($fmt['bits'], [8, 16, 24], true) || $fmt['channels'] < 1 || $fmt['channels'] > 2) return null;
        return ['ms' => (int) round($dataLen / $fmt['byteRate'] * 1000)];
    }
}
