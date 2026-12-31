<?php

namespace App\Support;

use App\Models\Client;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * The picture of a chat for its alert. The phone loads it while the app is closed and nobody is signed in,
 * so the address itself is the proof: it opens this one picture and nothing else, for two to three weeks.
 */
final class ChatAlertFace
{
    /** @return array{look: string, face?: string} without an address the phone draws the sign or the letters itself */
    public static function of(object $chat): array
    {
        $file = self::file($chat);
        $look = $chat->photo && $file ? 'photo' : $chat->kind;
        if (!$file) return ['look' => $look];
        // The same address for a whole week, so that a phone loads each picture once.
        $until = now()->startOfWeek()->addWeeks(3)->timestamp; $version = substr(hash('sha256', $file[0].'|'.filemtime($file[0])), 0, 12);
        return ['look' => $look, 'face' => Chats::address("face/{$chat->id}/$version/$until/".self::proof($chat->id, $version, $until))];
    }

    /** @return array{string, string}|null the file and its type */
    public static function open(string $id, string $version, int $until, string $proof): ?array
    {
        if (!hash_equals(self::proof($id, $version, $until), $proof) || $until < now()->timestamp) return null;
        $chat = DB::table('workspace_chats')->where('id', $id)->first();
        return $chat ? self::file($chat) : null;
    }

    private static function proof(string $id, string $version, int $until): string
    {
        return hash_hmac('sha256', "chat-face:$id.$version.$until", config('app.key'));
    }

    private static function file(object $chat): ?array
    {
        if ($chat->photo) {
            $path = Storage::disk('local')->path("chats/{$chat->photo}/poster.jpg");
            return is_file($path) ? [$path, 'image/jpeg'] : null;
        }
        $path = $chat->client_id ? (string) Client::whereKey($chat->client_id)->value('main_logo_path') : '';
        if ($path === '' || preg_match('#^(https?:|/)#', $path) || str_contains($path, '..')) return null;
        $disk = Storage::disk('public'); $small = dirname($path).'/display/'.basename($path).'.png';
        $full = $disk->path($disk->exists($small) ? $small : $path);
        $type = is_file($full) ? (@getimagesize($full)['mime'] ?? '') : '';
        return in_array($type, ['image/png', 'image/jpeg', 'image/webp'], true) ? [$full, $type] : null;
    }
}
