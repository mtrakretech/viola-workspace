<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;

/**
 * Who is writing, recording or sending something in a chat right now. It is worth nothing a few seconds later, so it
 * lives in tiny files and not in the database: one for each person in a chat, with what they do and since when.
 */
class ChatDoing
{
    public const KINDS = ['typing', 'recording', 'photo', 'video', 'file', 'voice'];
    /** A phone says it again every few seconds. One that went away is forgotten after this long. */
    private const SECONDS = 12;

    /** Says it, or takes it back with null. Open apps are only woken when something is different. */
    public static function say(string $chat, int $person, ?string $what): void
    {
        $disk = Storage::disk('local'); $file = self::file($chat, $person);
        $before = self::read($file);
        if ($what) $disk->put($file, $what.' '.now()->getTimestamp()); else $disk->delete($file);
        if ($before !== $what) LiveSignal::mark('chat-doing');
    }

    /**
     * @param iterable<string> $chats
     * @return list<array{chat: string, person: int, what: string}>
     */
    public static function in(iterable $chats, int $except): array
    {
        $all = [];
        foreach ($chats as $chat) foreach (Storage::disk('local')->files("chat-doing/$chat") as $file) {
            $person = (int) basename($file);
            if ($person !== $except && $what = self::read($file)) $all[] = ['chat' => $chat, 'person' => $person, 'what' => $what];
        }
        return $all;
    }

    private static function file(string $chat, int $person): string { return "chat-doing/$chat/$person"; }

    private static function read(string $file): ?string
    {
        // It may go away between two looks at it.
        [$what, $at] = explode(' ', (string) Storage::disk('local')->get($file)) + ['', 0];
        return in_array($what, self::KINDS, true) && now()->getTimestamp() - (int) $at <= self::SECONDS ? $what : null;
    }
}
