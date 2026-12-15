<?php

namespace App\Services;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class RoleTaskNotification
{
    public static function send(User $sender, string $title, string $body, string $url, array $recipientRoles = ['manager', 'content-writer'], string $audience = 'task-update', bool $greetRecipient = true): void
    {
        if ($audience === 'task-update' && now('Asia/Baghdad')->isFriday()) return;
        if ($greetRecipient && !str_contains($body, '{name}')) $body = 'سڵاو @{name}، '.$body;
        $recipients = User::where('is_active', true)->whereHas('roles', fn ($roles) => $roles->whereIn('slug', $recipientRoles))->whereDoesntHave('roles',fn($roles)=>$roles->where('slug','client'))->pluck('id');
        if ($recipients->isEmpty()) return;
        $now = now();
        $id = DB::table('workspace_announcements')->insertGetId([
            'created_by' => $sender->id, 'title' => $title, 'body' => $body, 'action_url' => $url,
            'audience' => $audience, 'sound' => 'chime', 'recipient_count' => $recipients->count(), 'created_at' => $now, 'updated_at' => $now,
        ]);
        foreach ($recipients->chunk(500) as $chunk) DB::table('workspace_announcement_recipients')->insert($chunk->map(fn ($userId) => [
            'announcement_id' => $id, 'user_id' => $userId, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now,
        ])->all());
        if (!app()->environment('local') && DB::table('workspace_push_keys')->where('id', 1)->exists()) {
            DB::table('workspace_push_subscriptions')->whereIn('user_id', $recipients)->select('id', 'user_id')->chunkById(500, function ($devices) use ($id) {
                foreach ($devices as $device) DeliverWorkspaceWebPush::dispatch($device->id, $device->user_id, $id)->afterCommit();
            });
        }
    }
}
