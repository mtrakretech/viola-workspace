<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/** What the new apps send in parts, in any order, and the messages that are seen before their file is there. */
final class ChatUploads
{
    public const PART = 6291456;
    private const ON_ITS_WAY = 'This file is still on its way.';
    private const TELL_EVERY = 5;

    private static function rows(): \Illuminate\Database\Query\Builder { return DB::table('workspace_chat_uploads'); }

    public static function of(int $user, string $upload): ?object
    {
        return self::rows()->where('user_id', $user)->where('upload', $upload)->first();
    }

    // MARK: Parts

    /** Whether this part may be written now. Call it while the file is locked. */
    public static function allow(int $user, string $upload, int $offset, int $size): void
    {
        $row = self::of($user, $upload);
        abort_if($row && (int) $row->size !== $size, 409, 'Upload size does not match.');
        abort_if($offset % self::PART !== 0 && $offset > self::received($row), 409, 'Upload offset does not match.');
    }

    /** @return array{received: int, size: int} */
    public static function wrote(int $user, string $upload, int $offset, int $length, int $size): array
    {
        self::rows()->insertOrIgnore(['user_id' => $user, 'upload' => $upload, 'size' => $size, 'there' => '[]', 'updated_at' => now()]);
        $row = self::of($user, $upload);
        $there = json_decode($row->there, true); $there[] = [$offset, $offset + $length]; sort($there);
        $joined = [];
        foreach ($there as [$from, $to]) {
            $last = array_key_last($joined);
            if ($last !== null && $from <= $joined[$last][1]) $joined[$last][1] = max($joined[$last][1], $to); else $joined[] = [$from, $to];
        }
        $row->there = json_encode($joined);
        self::rows()->where('id', $row->id)->update(['there' => $row->there, 'updated_at' => now()]);
        if ($row->message_seq) self::tell($row);
        return ['received' => self::received($row), 'size' => $size];
    }

    /** Everybody sees how far it is, but not with every part. */
    private static function tell(object $row): void
    {
        $percent = self::percent($row);
        // Only one of two parts that arrive together moves it on.
        if (!self::rows()->where('id', $row->id)->where('told_at', '<=', now()->subSeconds(self::TELL_EVERY))->update(['told_at' => now()])) return;
        $message = DB::table('workspace_chat_messages')->where('seq', $row->message_seq)->where('waiting', '>=', 0)->where('waiting', '<>', $percent)->first(['seq', 'chat_id']);
        if ($message) self::mark($message, ['waiting' => $percent]);
    }

    private static function mark(object $message, array $change): void
    {
        DB::transaction(fn () => DB::table('workspace_chat_messages')->where('seq', $message->seq)->where('deleted', false)->whereNotNull('waiting')->update($change + ['revision' => Chats::touch($message->chat_id)]));
    }

    /** Bytes from the start without a gap. */
    public static function received(?object $row): int
    {
        $first = $row ? json_decode($row->there, true)[0] ?? null : null;
        return $first && $first[0] === 0 ? $first[1] : 0;
    }

    private static function percent(object $row): int
    {
        return (int) floor(array_sum(array_map(fn ($one) => $one[1] - $one[0], json_decode($row->there, true))) * 100 / $row->size);
    }

    /** @return list<int> the numbers of the parts that are there from their first to their last byte */
    public static function parts(?object $row): array
    {
        if (!$row) return [];
        $parts = [];
        foreach (json_decode($row->there, true) as [$from, $to]) {
            for ($number = (int) ceil($from / self::PART); min(($number + 1) * self::PART, (int) $row->size) <= $to && $number * self::PART < $to; $number++) $parts[] = $number;
        }
        return $parts;
    }

    public static function isWhole(object $row): bool { return self::received($row) === (int) $row->size; }

    public static function forget(int $user, string $upload): void
    {
        self::rows()->where('user_id', $user)->where('upload', $upload)->delete();
        Storage::disk('local')->delete(ChatFiles::part($user, $upload));
    }

    /** Bytes that were promised and have no place in a message yet. */
    public static function onTheirWay(): int
    {
        $rows = self::rows()->get(['user_id', 'upload', 'size', 'message_seq']);
        $known = $rows->mapWithKeys(fn ($row) => [ChatFiles::part($row->user_id, $row->upload) => true]);
        $disk = Storage::disk('local'); $old = array_filter($disk->files('chats/uploads'), fn ($file) => !isset($known[$file]));
        return (int) $rows->whereNull('message_seq')->sum('size') + array_sum(array_map(fn ($file) => (int) @filesize($disk->path($file)), $old));
    }

    // MARK: Messages that wait for their file

    /** @return int percent that is there already */
    public static function attach(int $user, array $one, int $seq): int
    {
        self::rows()->insertOrIgnore(['user_id' => $user, 'upload' => $one['upload'], 'size' => $one['size'], 'there' => '[]', 'updated_at' => now()]);
        $row = self::of($user, $one['upload']);
        abort_if((int) $row->size !== (int) $one['size'] || $row->message_seq, 422, 'This upload belongs to something else.');
        self::rows()->where('id', $row->id)->update(['message_seq' => $seq, 'told_at' => now(), 'updated_at' => now()]);
        return self::percent($row);
    }

    /** The sender says that all of it is there. @return bool false while the worker prepares it */
    public static function ready(object $message): bool
    {
        abort_if((int) $message->waiting === -1, 422, 'This file could not be prepared. Please send it again.');
        $row = self::rows()->where('message_seq', $message->seq)->first();
        abort_unless($row && self::isWhole($row), 409, self::ON_ITS_WAY);
        if ($row->state !== null) return false;
        $kind = DB::table('workspace_chat_files')->where('message_seq', $message->seq)->value('kind');
        // Such a film takes longer than anybody waits for an answer.
        $isLong = $kind === 'video' && $row->size > config('services.chat_files.worker_video_mb') * 1048576;
        if (!self::rows()->where('id', $row->id)->whereNull('state')->update(['state' => $isLong ? 'working' : 'now', 'updated_at' => now()])) return false;
        if ($isLong) { self::mark($message, ['waiting' => 100]); return false; }
        try { self::finish($row, 90); } catch (\Throwable $error) {
            if (self::isFault($error)) self::giveUp($row); else self::rows()->where('id', $row->id)->update(['state' => null]);
            throw $error;
        }
        return true;
    }

    /** The file itself is the reason, so trying again would not help. */
    private static function isFault(\Throwable $error): bool { return $error instanceof HttpExceptionInterface && $error->getStatusCode() < 500; }

    public static function isAnyWaiting(): bool { return self::rows()->whereNotNull('state')->exists(); }

    /** For the worker. @return bool whether there was one */
    public static function prepareNext(int $seconds): bool
    {
        // One that a request began and never finished counts as well.
        $row = self::rows()->where(fn ($query) => $query->where('state', 'working')->orWhere(fn ($query) => $query->where('state', 'now')->where('updated_at', '<', now()->subMinutes(10))))
            ->where(fn ($query) => $query->where('tries', 0)->orWhere('updated_at', '<=', now()->subMinute()))->orderBy('id')->first();
        if (!$row) return false;
        self::rows()->where('id', $row->id)->update(['state' => 'working', 'tries' => $row->tries + 1, 'updated_at' => now()]);
        try { self::finish($row, $seconds); } catch (\Throwable $error) {
            if (self::isFault($error) || $row->tries >= 4) self::giveUp($row);
            if (!self::isFault($error)) report($error);
        }
        return true;
    }

    private static function giveUp(object $row): void
    {
        $message = DB::table('workspace_chat_messages')->where('seq', $row->message_seq)->first();
        if ($message) self::mark($message, ['waiting' => -1]);
        self::rows()->where('id', $row->id)->update(['state' => null]);
    }

    /** Makes it a message like any other, and only now the others hear of it. */
    private static function finish(object $row, int $seconds): void
    {
        $file = DB::table('workspace_chat_files')->where('message_seq', $row->message_seq)->first();
        if (!$file) { self::forget($row->user_id, $row->upload); return; }
        $made = ChatFiles::finish($file, ChatFiles::part($row->user_id, $row->upload), (int) $row->size, $seconds);
        $isThere = DB::transaction(function () use ($row, $file, $made) {
            $chat = DB::table('workspace_chat_messages')->where('seq', $row->message_seq)->value('chat_id');
            $revision = $chat ? Chats::touch($chat) : 0;
            $message = DB::table('workspace_chat_messages')->where('seq', $row->message_seq)->where('deleted', false)->first();
            if (!$message) return false;
            DB::table('workspace_chat_files')->where('id', $file->id)->update($made);
            DB::table('workspace_chat_messages')->where('seq', $message->seq)->update(['waiting' => null, 'revision' => $revision]);
            self::rows()->where('id', $row->id)->delete();
            ChatVault::keep([$made + (array) $file]);
            Chats::ring($message->chat_id, (int) $message->user_id, (int) $message->seq, (string) $message->body);
            return true;
        });
        self::forget($row->user_id, $row->upload);
        // Deleted while it was prepared.
        if (!$isThere) ChatFiles::forget([$file->folder]);
    }

    /** @param iterable<int> $seqs messages that go away */
    public static function cancel(iterable $seqs): void
    {
        foreach (self::rows()->whereIn('message_seq', $seqs)->get() as $row) self::forget($row->user_id, $row->upload);
    }

    /** A day after its last part an upload goes, and with it the message that waited for it. */
    public static function prune(): void
    {
        foreach (self::rows()->whereNull('state')->where('updated_at', '<', now()->subDay())->get() as $row) {
            $message = $row->message_seq ? DB::table('workspace_chat_messages')->where('seq', $row->message_seq)->where('deleted', false)->first() : null;
            if ($message && $message->waiting !== null) Chats::erase($message->chat_id, collect([$message]));
            self::forget($row->user_id, $row->upload);
        }
    }

    public static function isKnown(string $file): bool
    {
        return preg_match('~/(\d+)-([0-9a-f-]{36})\.part$~i', $file, $match) && self::of((int) $match[1], $match[2]);
    }
}
