<?php

namespace App\Support;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\Story;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Story notifications to one person. They never carry private words, and super admins cannot list them. */
final class StoryNotice
{
    public const AUDIENCE = 'story';

    /** Everyone who was mentioned, once each. Called when the story can be opened. */
    public static function mentions(Story $story): void
    {
        foreach (DB::table('story_mentions')->where('story_id', $story->id)->whereNull('notified_at')->pluck('user_id') as $id) {
            if (!DB::table('story_mentions')->where('story_id', $story->id)->where('user_id', $id)->whereNull('notified_at')->update(['notified_at' => now()])) continue;
            $user = User::find($id);
            if ($user && StoryAccess::for($user)['watch']) self::send($story, $story->user, $user, 'ناوت هێنرا 📣', self::name($story->user).' لە ستۆرییەکەیدا ناوی تۆی هێناوە.');
        }
    }

    public static function reply(Story $story, User $from): void
    {
        self::send($story, $from, $story->user, 'نامەی نوێ 💬', self::name($from).' نامەیەکی بۆ ستۆرییەکەت نارد.');
    }

    public static function answer(Story $story, User $from): void
    {
        self::send($story, $from, $story->user, 'وەڵامی نوێ 💬', self::name($from).' وەڵامی پرسیاری ستۆرییەکەتی دایەوە.');
    }

    /** One notice per story per hour: later likes are added to it instead of sending another. */
    public static function like(Story $story, User $from): void
    {
        $cache = Cache::store('file');
        $key = 'story-likes:'.$story->id;
        $cache->lock($key.':lock', 10)->block(5, function () use ($cache, $key, $story, $from) {
            $sent = $cache->get($key);
            if (!$sent) {
                $id = self::send($story, $from, $story->user, 'ستۆرییەکەت ❤️', self::name($from).' ستۆرییەکەتی بەدڵ بوو.');
                if ($id) $cache->put($key, ['notice' => $id, 'people' => [$from->id], 'until' => now()->addHour()->timestamp], now()->addHour());
                return;
            }
            if (in_array($from->id, $sent['people'])) return;
            $sent['people'][] = $from->id;
            $others = count($sent['people']) - 1;
            DB::table('workspace_announcements')->where('id', $sent['notice'])->update(['body' => self::name($from)." و {$others} کەسی تر ستۆرییەکەتیان بەدڵ بوو.", 'updated_at' => now()]);
            $cache->put($key, $sent, now()->setTimestamp($sent['until']));
        });
    }

    private static function name(User $user): string
    {
        return DailyStaffNotifications::isolate(DailyStaffNotifications::firstName($user->name));
    }

    private static function send(Story $story, User $from, User $to, string $title, string $body): ?int
    {
        if (!$to->is_active || $to->id === $from->id) return null;
        $now = now();
        $id = DB::table('workspace_announcements')->insertGetId([
            'created_by' => $from->id, 'title' => $title, 'body' => "\u{200F}".$body, 'action_url' => '/?story='.$story->id,
            'audience' => self::AUDIENCE, 'sound' => 'chime', 'recipient_count' => 1, 'created_at' => $now, 'updated_at' => $now,
        ]);
        DB::table('workspace_announcement_recipients')->insert(['announcement_id' => $id, 'user_id' => $to->id, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now]);
        if (!app()->environment('local') && DB::table('workspace_push_keys')->where('id', 1)->exists()) {
            foreach (DB::table('workspace_push_subscriptions')->where('user_id', $to->id)->pluck('id') as $device) DeliverWorkspaceWebPush::dispatch($device, $to->id, $id)->afterCommit();
        }
        return $id;
    }
}
