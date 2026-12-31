<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('workspace_chats', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('kind', 8);
            $table->string('name', 120)->default('');
            $table->text('about')->nullable();
            $table->string('photo', 120)->nullable();
            // One group for each client. The team's own chat holds the only "team".
            $table->foreignId('client_id')->nullable()->unique()->constrained('clients')->cascadeOnDelete();
            $table->string('single', 8)->nullable()->unique();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->json('rules')->nullable();
            // Counts every change, so a phone asks only for what is new to it.
            $table->unsignedBigInteger('revision')->default(0);
            $table->timestamps();
        });
        Schema::create('workspace_chat_members', function (Blueprint $table) {
            $table->foreignUuid('chat_id')->constrained('workspace_chats')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('standing', 8)->default('member');
            // Messages up to this one were written before this person came, and stay hidden.
            $table->unsignedBigInteger('hidden_to')->default(0);
            $table->unsignedBigInteger('read_to')->default(0);
            $table->boolean('marked_unread')->default(false);
            $table->boolean('muted')->default(false);
            $table->boolean('archived')->default(false);
            $table->unsignedInteger('pin')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->primary(['chat_id', 'user_id']);
        });
        Schema::create('workspace_chat_messages', function (Blueprint $table) {
            $table->id('seq');
            $table->uuid('id')->unique();
            $table->foreignUuid('chat_id')->constrained('workspace_chats')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // The name stays when the account is gone.
            $table->string('author', 255)->nullable();
            $table->boolean('note')->default(false);
            $table->text('body')->nullable();
            $table->json('poll')->nullable();
            $table->json('spot')->nullable();
            $table->uuid('reply_to')->nullable();
            $table->string('forwarded_from', 255)->nullable();
            $table->boolean('pinned')->default(false);
            $table->boolean('edited')->default(false);
            $table->boolean('deleted')->default(false);
            $table->unsignedBigInteger('revision');
            $table->timestamp('created_at')->nullable();
            $table->index(['chat_id', 'seq']);
            $table->index(['chat_id', 'revision']);
        });
        Schema::create('workspace_chat_reactions', function (Blueprint $table) {
            $table->foreignId('message_seq')->constrained('workspace_chat_messages', 'seq')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('emoji', 40);
            $table->primary(['message_seq', 'user_id']);
        });
        Schema::create('workspace_chat_votes', function (Blueprint $table) {
            $table->foreignId('message_seq')->constrained('workspace_chat_messages', 'seq')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('option');
            $table->primary(['message_seq', 'user_id', 'option']);
        });
        Schema::create('workspace_chat_reads', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('chat_id')->constrained('workspace_chats')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('read_to');
            $table->timestamp('created_at')->nullable();
            $table->index(['chat_id', 'read_to']);
        });
        Schema::create('workspace_chat_files', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('message_seq')->constrained('workspace_chat_messages', 'seq')->cascadeOnDelete();
            $table->unsignedTinyInteger('place');
            $table->string('kind', 8);
            // A forwarded file shares the folder of the first one.
            $table->uuid('folder')->index();
            $table->string('file', 20);
            $table->string('preview', 20)->nullable();
            $table->string('name', 255)->default('');
            $table->unsignedBigInteger('bytes');
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->float('seconds')->nullable();
            $table->json('wave')->nullable();
        });
    }

    public function down(): void
    {
        foreach (['files', 'reads', 'votes', 'reactions', 'messages', 'members'] as $part) Schema::dropIfExists('workspace_chat_'.$part);
        Schema::dropIfExists('workspace_chats');
    }
};
