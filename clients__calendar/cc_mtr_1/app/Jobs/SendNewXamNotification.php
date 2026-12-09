<?php

namespace App\Jobs;

use App\Models\User;
use App\Services\RoleTaskNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class SendNewXamNotification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;
    public int $timeout = 25;

    public function __construct(
        public int $senderId,
        public string $title,
        public string $body,
        public string $url,
    ) {
        $this->onConnection('workspace-push')->onQueue('workspace-push-web');
    }

    public function handle(): void
    {
        $sender = User::find($this->senderId);
        if (!$sender) return;

        DB::transaction(function () use ($sender) {
            // Idempotent: a retried or duplicated job must not create a second notice.
            if (DB::table('workspace_announcements')->where('title', $this->title)->where('action_url', $this->url)
                ->where('created_at', '>=', now()->subMinutes(10))->exists()) return;
            RoleTaskNotification::send($sender, $this->title, $this->body, $this->url, ['viola-staff']);
        });
    }
}
