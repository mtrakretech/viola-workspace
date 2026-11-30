<?php

namespace App\Services;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class RoleTaskNotification
{
    public static function send(User $sender, string $title, string $body, string $url, array $recipientRoles = ['manager', 'content-writer']): void
    {
        $recipients = User::where('is_active', true)->whereHas('roles', fn ($roles) => $roles->whereIn('slug', $recipientRoles))->pluck('id');
        if ($recipients->isEmpty()) return;
        $now = now();
        $id = DB::table('workspace_announcements')->insertGetId([
            'created_by' => $sender->id, 'title' => $title, 'body' => $body, 'action_url' => $url,
            'audience' => 'task-update', 'sound' => 'silent', 'recipient_count' => $recipients->count(), 'created_at' => $now, 'updated_at' => $now,
        ]);
        foreach ($recipients->chunk(500) as $chunk) DB::table('workspace_announcement_recipients')->insert($chunk->map(fn ($userId) => [
            'announcement_id' => $id, 'user_id' => $userId, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now,
        ])->all());
        if (DB::table('workspace_push_keys')->where('id', 1)->exists()) {
            DB::table('workspace_push_subscriptions')->whereIn('user_id', $recipients)->select('id', 'user_id')->chunkById(500, function ($devices) use ($id) {
                foreach ($devices as $device) DeliverWorkspaceWebPush::dispatch($device->id, $device->user_id, $id)->afterCommit();
            });
        }
    }
}
