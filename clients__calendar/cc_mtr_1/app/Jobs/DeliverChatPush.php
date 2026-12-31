<?php

namespace App\Jobs;

use App\Support\ChatAlertFace;
use App\Support\Chats;
use App\Support\PushDevices;
use Illuminate\Support\Facades\DB;

/** A new chat message on one phone. It never enters the inbox: the chat itself is where it is read. */
class DeliverChatPush extends DeliverWorkspaceWebPush
{
    public function __construct(int $deviceId, int $userId, public int $messageSeq)
    {
        parent::__construct($deviceId, $userId);
    }

    protected function payload(object $device): ?array
    {
        if (!PushDevices::isNative($device) || PushDevices::replaced($device)) return null;
        // Read on another phone meanwhile, made silent, left or deleted: then there is nothing to ring for.
        $message = DB::table('workspace_chat_messages as messages')->join('workspace_chats as chats', 'chats.id', '=', 'messages.chat_id')->leftJoin('clients', 'clients.id', '=', 'chats.client_id')
            ->join('workspace_chat_members as mine', fn ($join) => $join->on('mine.chat_id', '=', 'chats.id')->where('mine.user_id', $this->userId))
            ->where('messages.seq', $this->messageSeq)->where('messages.deleted', false)
            ->whereColumn('mine.read_to', '<', 'messages.seq')->whereColumn('mine.hidden_to', '<', 'messages.seq')
            ->first(['messages.*', 'chats.name', 'chats.kind', 'chats.photo', 'chats.client_id', 'clients.name as client', 'mine.muted']);
        if (!$message || $message->muted && !in_array($this->userId, Chats::called((string) $message->body, Chats::names($message->chat_id)), true)) return null;

        // Chats ring with the iPhone's own sound. Android chooses its own by the address.
        return ['sound' => 'default', 'title' => $message->name ?: ($message->client ?? 'Group'), 'body' => explode(' ', trim((string) $message->author))[0].': '.$this->words($message), 'url' => '/?chat='.$message->chat_id, 'chat' => $message->chat_id]
            + ChatAlertFace::of((object) ['id' => $message->chat_id, 'kind' => $message->kind, 'photo' => $message->photo, 'client_id' => $message->client_id]);
    }

    private function words(object $message): string
    {
        $text = trim(preg_replace('/\s+/u', ' ', (string) $message->body));
        if ($text !== '') return mb_strlen($text) > 160 ? mb_substr($text, 0, 159).'…' : $text;
        if ($message->poll) return json_decode($message->poll, true)['question'];
        if ($message->spot) return 'Location';
        $file = DB::table('workspace_chat_files')->where('message_seq', $message->seq)->orderBy('place')->first(['kind', 'name']);
        return match ($file?->kind) { 'photo' => 'Photo', 'video' => 'Video', 'voice' => 'Voice message', default => $file?->name ?: 'File' };
    }
}
