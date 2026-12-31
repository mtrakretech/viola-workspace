<?php

namespace App\Support;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** Tells the super admins, in their inbox and on their phones, that something of the workspace needs a look. */
final class AdminNotice
{
    public static function send(string $title, string $body): void
    {
        $admins = User::where('is_active', true)->whereHas('roles', fn ($query) => $query->where('slug', 'super-admin'))->orderBy('id')->pluck('id');
        if ($admins->isEmpty()) return;
        $now = now();
        $id = DB::table('workspace_announcements')->insertGetId(['created_by' => $admins[0], 'title' => $title, 'body' => $body, 'action_url' => '/', 'audience' => 'task-update', 'sound' => 'chime',
            'recipient_count' => $admins->count(), 'created_at' => $now, 'updated_at' => $now]);
        DB::table('workspace_announcement_recipients')->insert($admins->map(fn ($admin) => ['announcement_id' => $id, 'user_id' => $admin, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now])->all());
        if (app()->environment('local') || !DB::table('workspace_push_keys')->where('id', 1)->exists()) return;
        foreach (DB::table('workspace_push_subscriptions')->whereIn('user_id', $admins)->get(['id', 'user_id']) as $device) DeliverWorkspaceWebPush::dispatch($device->id, $device->user_id, $id)->afterCommit();
    }
}
