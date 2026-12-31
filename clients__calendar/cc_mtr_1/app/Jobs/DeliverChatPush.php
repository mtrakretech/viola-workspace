<?php

namespace App\Jobs;

use App\Support\ChatAlertFace;
use App\Support\Chats;
use App\Support\PushDevices;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** A new chat message on one phone, or a reaction to one of its owner's. It never enters the inbox: the chat itself is where it is read. */
class DeliverChatPush extends DeliverWorkspaceWebPush
{
    /** The person who reacted, when this is about a reaction. */
    public ?int $reactedBy = null;
    /** Its file came later than what this person has read since, so having read that far says nothing. */
    public bool $cameLate = false;

    public function __construct(int $deviceId, int $userId, public int $messageSeq, ?int $reactedBy = null, bool $cameLate = false)
    {
        parent::__construct($deviceId, $userId);
        $this->reactedBy = $reactedBy;
        $this->cameLate = $cameLate;
    }

    /** One person rings once for one message, however often the picture is changed or taken off and put back. */
    public static function reactionKey(int $seq, int $person): string { return "chat-reaction-rang:$seq:$person"; }

    protected function payload(object $device): ?array
    {
        if (!PushDevices::isNative($device) || PushDevices::replaced($device)) return null;
        // Read on another phone meanwhile, made silent, left or deleted: then there is nothing to ring for.
        $message = DB::table('workspace_chat_messages as messages')->join('workspace_chats as chats', 'chats.id', '=', 'messages.chat_id')->leftJoin('clients', 'clients.id', '=', 'chats.client_id')
            ->join('workspace_chat_members as mine', fn ($join) => $join->on('mine.chat_id', '=', 'chats.id')->where('mine.user_id', $this->userId))
            ->where('messages.seq', $this->messageSeq)->where('messages.deleted', false)
            ->when($this->reactedBy === null, fn ($query) => $query->when(!$this->cameLate, fn ($query) => $query->whereColumn('mine.read_to', '<', 'messages.seq')), fn ($query) => $query->where('messages.user_id', $this->userId))
            ->whereColumn('mine.hidden_to', '<', 'messages.seq')
            ->first(['messages.*', 'chats.name', 'chats.kind', 'chats.photo', 'chats.client_id', 'clients.name as client', 'mine.muted']);
        if (!$message) return null;
        if ($this->reactedBy !== null) {
            $what = $message->muted ? null : $this->reaction($message);
        } else {
            $isCalled = in_array($this->userId, Chats::called((string) $message->body, Chats::names($message->chat_id)), true);
            if ($message->muted && !$isCalled) return null;
            $isAnswer = !$isCalled && $message->reply_to && DB::table('workspace_chat_messages')->where('id', $message->reply_to)->where('user_id', $this->userId)->exists();
            $what = self::first($message->author).($isCalled ? ' mentioned you: ' : ($isAnswer ? ' replied to you: ' : ': ')).$this->words($message);
        }
        if ($what === null) return null;
        // What is meant for this person opens at that very message. Other messages open where the reading stopped.
        $url = '/?chat='.$message->chat_id.($this->reactedBy !== null || $isCalled || $isAnswer ? '&message='.$message->id : '');

        // Chats ring with the iPhone's own sound. Android chooses its own by the address.
        return ['sound' => 'default', 'title' => $message->name ?: ($message->client ?? 'Group'), 'body' => $what, 'url' => $url, 'chat' => $message->chat_id]
            + ChatAlertFace::of((object) ['id' => $message->chat_id, 'kind' => $message->kind, 'photo' => $message->photo, 'client_id' => $message->client_id]);
    }

    private static function first(?string $name): string { return explode(' ', trim((string) $name))[0]; }

    private static function short(object $message, int $most): string
    {
        $text = trim(preg_replace('/\s+/u', ' ', (string) $message->body));
        return mb_strlen($text) > $most ? mb_substr($text, 0, $most - 1).'…' : $text;
    }

    /** "Sara reacted ❤️ to your photo", or nothing when it was taken off before the phone rang. */
    private function reaction(object $message): ?string
    {
        $one = DB::table('workspace_chat_reactions as reactions')->join('users', 'users.id', '=', 'reactions.user_id')
            ->where('reactions.message_seq', $message->seq)->where('reactions.user_id', $this->reactedBy)->first(['reactions.emoji', 'users.name']);
        if (!$one) {
            // Nobody heard of it, so a later one is news.
            Cache::forget(self::reactionKey($message->seq, $this->reactedBy));
            return null;
        }
        $text = self::short($message, 80);
        $kind = $text === '' && !$message->poll && !$message->spot ? DB::table('workspace_chat_files')->where('message_seq', $message->seq)->orderBy('place')->value('kind') : null;
        $what = match (true) {
            $text !== '' => '“'.$text.'”',
            (bool) $message->poll => 'your '.(json_decode($message->poll, true)['isChecklist'] ?? false ? 'checklist' : 'poll'),
            (bool) $message->spot => 'your location',
            default => 'your '.(['photo' => 'photo', 'video' => 'video', 'voice' => 'voice message'][$kind] ?? 'file'),
        };
        return self::first($one->name)." reacted {$one->emoji} to $what";
    }

    private function words(object $message): string
    {
        if (($text = self::short($message, 160)) !== '') return $text;
        if ($message->poll) return json_decode($message->poll, true)['question'];
        if ($message->spot) return 'Location';
        $file = DB::table('workspace_chat_files')->where('message_seq', $message->seq)->orderBy('place')->first(['kind', 'name']);
        return match ($file?->kind) { 'photo' => 'Photo', 'video' => 'Video', 'voice' => 'Voice message', default => $file?->name ?: 'File' };
    }
}
