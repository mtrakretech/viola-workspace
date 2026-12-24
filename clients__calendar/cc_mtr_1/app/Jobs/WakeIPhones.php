<?php

namespace App\Jobs;

use App\Services\WorkspaceApnsPush;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\{Crypt, DB};

/** Silently wakes the closed app on one person's iPhones, so it hands over the tokens of the reminder cards iOS started. */
class WakeIPhones implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;
    public int $timeout = 60;

    public function __construct(public int $user)
    {
        $this->onConnection('workspace-push')->onQueue('workspace-push-apple');
    }

    public function handle(WorkspaceApnsPush $apns): void
    {
        foreach (DB::table('workspace_push_subscriptions')->where('user_id', $this->user)->pluck('subscription') as $subscription) {
            try { $endpoint = (string) (json_decode(Crypt::decryptString($subscription), true)['endpoint'] ?? ''); } catch (\Throwable) { continue; }
            if (WorkspaceApnsPush::isApnsEndpoint($endpoint)) $apns->wake($endpoint);
        }
    }
}
