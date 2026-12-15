<?php
namespace App\Services;
use App\Models\User;
use Illuminate\Support\Facades\DB;
class PostedWorkNotification
{
    public static function send(User $actor, string $key, string $client, string $url, bool $isReel = false): void
    {
        $url .= (str_contains($url, '#') ? '&' : '#').'posted-notice='.$key;
        if (DB::table('workspace_announcements')->where('action_url', $url)->exists()) return;
        $kind = $isReel ? 'ڕیل' : 'دیزاین';
        $title = ($isReel ? '🎬 ' : '🎨 ').$kind.' پۆست کرا';
        $body = "\u{200F}".'سڵاو {name}، '.$kind.'ی '.\App\Support\DailyStaffNotifications::isolate($client).' پۆست کرا.';
        RoleTaskNotification::send($actor, $title, $body, $url, ['viola-staff'], 'work-posted');
    }
}
