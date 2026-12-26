<?php

namespace App\Support;

use App\Jobs\SendStoryAhead;
use App\Models\Story;
use App\Models\User;
use App\Services\{WorkspaceApnsPush, WorkspaceFcmPush};
use Illuminate\Support\Facades\{Cache, Crypt, DB};

/**
 * New stories are on the phone before anyone opens the app. A posted story silently wakes the Android and iPhone apps
 * of everyone who may watch it; the app then asks for this list and downloads what it does not have yet.
 * Browsers cannot be woken silently: public/service-worker.js does the same when any notification arrives.
 */
final class StoryAhead
{
    private const HOURS = 48;
    private const WAIT = 15;

    public static function tell(Story $story): void
    {
        if (app()->environment('local')) return;
        $story = Story::with(['user.roles', 'mentioned:id'])->find($story->id);
        $devices = DB::table('workspace_push_subscriptions')->where('user_id', '!=', $story?->user_id)->get(['id', 'user_id', 'subscription'])->filter(fn ($device) => self::endpoint($device) !== null);
        if (!$story || $story->status !== 'ready' || (!$story->media && !$story->audio) || $devices->isEmpty()) return;
        $general = StoryAccess::general();
        foreach (User::with('roles')->where('is_active', true)->whereIn('id', $devices->pluck('user_id')->unique())->get() as $user) {
            if (!StoryAccess::canSee($user, StoryAccess::for($user), $general, $story)) continue;
            foreach ($devices->where('user_id', $user->id) as $device) {
                // Several stories posted together wake a phone once. The mark ends before the message leaves, so none is missed.
                if (Cache::add('story-ahead:'.$device->id, 1, self::WAIT - 1)) SendStoryAhead::dispatch($device->id, $user->id)->delay(now()->addSeconds(self::WAIT))->afterCommit();
            }
        }
    }

    /** The address of an Android or iPhone app; null for browsers. */
    public static function endpoint(object $device): ?string
    {
        try { $endpoint = (string) (json_decode(Crypt::decryptString($device->subscription), true)['endpoint'] ?? ''); } catch (\Throwable) { return null; }
        return WorkspaceApnsPush::isApnsEndpoint($endpoint) || WorkspaceFcmPush::isFcmEndpoint($endpoint) ? $endpoint : null;
    }

    /** Nobody is signed in while a phone works in the background. This opens stories only, for one person and two days. */
    public static function ticket(int $user): string
    {
        $text = $user.'.'.now()->addHours(self::HOURS)->timestamp;
        return $text.'.'.hash_hmac('sha256', 'story-ahead:'.$text, config('app.key'));
    }

    public static function person(string $ticket): ?User
    {
        if (!preg_match('/^(\d{1,18})\.(\d{10})\.([0-9a-f]{64})$/D', $ticket, $part)) return null;
        if (!hash_equals(hash_hmac('sha256', "story-ahead:{$part[1]}.{$part[2]}", config('app.key')), $part[3]) || (int) $part[2] < now()->timestamp) return null;
        return User::where('is_active', true)->find((int) $part[1]);
    }

    /** @return array{person: int, files: array<int, array{path: string, type: string}>} unwatched stories first, pictures before films */
    public static function list(User $user): array
    {
        $stories = collect(StoryAccess::feed($user)['people'] ?? [])->flatMap(fn ($person) => $person['stories'])->sortBy(fn ($story) => $story['seen'] ? 1 : 0)->values();
        $of = fn (string $part, string $type) => $stories->filter(fn ($story) => $story[$part])->map(fn ($story) => ['path' => $story[$part], 'type' => $part === 'media' && $story['kind'] === 'photo' ? 'image/webp' : $type]);
        $media = $of('media', 'video/mp4');
        return ['person' => $user->id, 'files' => $media->where('type', 'image/webp')->concat($of('poster', 'image/jpeg'))->concat($media->where('type', 'video/mp4'))->concat($of('audio', 'audio/mp4'))->values()->all()];
    }
}
