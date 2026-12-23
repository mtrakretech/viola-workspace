<?php

namespace App\Console\Commands;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\User;
use App\Support\StoryAccess;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Tells the team once that Stories are here. Shows what would be sent; sends only with --send. */
class AnnounceStories extends Command
{
    protected $signature = 'stories:announce {--from= : Id of the super admin who sends it} {--send : Really send it}';
    protected $description = 'Tell the team about Stories (once)';

    public const REQUEST = '5707e1e5-0000-4000-8000-20261223a001';
    public const TITLE = 'ستۆری هات بۆ ڤایۆلا ✨';
    public const BODY = "\u{200F}سڵاو {name} 👋 لەمڕۆوە دەتوانیت ستۆری دابنێیت 📸\nوێنە، ڤیدیۆ، گۆرانی و ستیکەر زیاد بکە، ستۆری هاوڕێکانت ببینە و کاردانەوەیان بۆ بنێرە ❤️🔥\nلە سەرەوەی پەڕەی سەرەکی دەست لە + بدە.";

    public function handle(): int
    {
        // Only people who can really watch stories; clients cannot.
        $people = User::with('roles')->where('is_active', true)->get()->filter(fn (User $user) => !$user->isClient() && StoryAccess::for($user)['watch'])->pluck('id');
        $devices = DB::table('workspace_push_subscriptions')->whereIn('user_id', $people)->get(['id', 'user_id']);
        $this->line(self::TITLE); $this->line(self::BODY);
        $this->info("{$people->count()} people, {$devices->count()} devices.");
        if (!$this->option('send')) { $this->comment('Not sent. Add --from=<super admin id> --send to send it.'); return self::SUCCESS; }

        $from = User::find($this->option('from'));
        if (!$from?->is_active || !$from->isSuperAdmin()) { $this->error('--from must be an active super admin.'); return self::FAILURE; }
        if ($people->isEmpty()) { $this->error('Nobody can watch stories.'); return self::FAILURE; }
        $id = DB::transaction(function () use ($from, $people) {
            DB::table('users')->where('id', $from->id)->lockForUpdate()->first(['id']);
            if (DB::table('workspace_announcements')->where('request_id', self::REQUEST)->exists()) return null;
            $now = now();
            $id = DB::table('workspace_announcements')->insertGetId([
                'created_by' => $from->id, 'request_id' => self::REQUEST, 'title' => self::TITLE, 'body' => self::BODY, 'action_url' => '/?tool=stories',
                'audience' => 'employees', 'sound' => 'chime', 'recipient_count' => $people->count(), 'created_at' => $now, 'updated_at' => $now,
            ]);
            DB::table('workspace_announcement_recipients')->insert($people->map(fn ($user) => ['announcement_id' => $id, 'user_id' => $user, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now])->values()->all());
            return $id;
        });
        if (!$id) { $this->warn('Already sent before. Nothing was sent.'); return self::SUCCESS; }
        if (!app()->environment('local') && DB::table('workspace_push_keys')->where('id', 1)->exists()) {
            foreach ($devices as $device) DeliverWorkspaceWebPush::dispatch($device->id, $device->user_id, $id);
        }
        $this->info("Sent as notification {$id}.");
        return self::SUCCESS;
    }
}
