<?php

namespace App\Jobs;

use App\Services\{WorkspaceApnsPush, WorkspaceFcmPush};
use App\Support\StoryAhead;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

/** Shows nothing: lets one phone download new stories in the background. When it is lost, the app loads them once it opens. */
class SendStoryAhead implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;
    public int $timeout = 25;

    public function __construct(public int $device, public int $user)
    {
        $this->onConnection('workspace-push')->onQueue('workspace-push-android');
    }

    public function handle(WorkspaceApnsPush $apns, WorkspaceFcmPush $fcm): void
    {
        $device = DB::table('workspace_push_subscriptions')->where('id', $this->device)->where('user_id', $this->user)->first();
        $endpoint = $device ? StoryAhead::endpoint($device) : null;
        if (!$endpoint) return;
        $ticket = StoryAhead::ticket($this->user);
        if (WorkspaceApnsPush::isApnsEndpoint($endpoint)) $apns->wake($endpoint, ['stories' => $ticket]);
        // Android apps before this existed show an empty notification for a kind they do not know; a logo without a name they ignore.
        else $fcm->data(rawurldecode(ltrim((string) parse_url($endpoint, PHP_URL_PATH), '/')), ['kind' => 'reminder-logo', 'stories' => $ticket], 'stories', false);
    }
}
