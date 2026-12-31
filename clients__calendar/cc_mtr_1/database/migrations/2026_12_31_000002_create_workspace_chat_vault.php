<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Only adds: what is there stays as it is, and the code of before works with it. */
return new class extends Migration {
    public function up(): void
    {
        // One row for each stored file. A forwarded file shares its folder, so it is stored once.
        Schema::create('workspace_chat_vault', function (Blueprint $table) {
            $table->id();
            $table->uuid('folder');
            $table->string('part', 8);
            $table->string('file', 20);
            $table->unsignedBigInteger('bytes');
            $table->string('sha256', 64)->nullable();
            // Its number in the outside store.
            $table->unsignedBigInteger('message_id')->nullable();
            // waiting, sending, checked, failed, or gone: nobody uses it any more and it is dropped outside too
            $table->string('status', 8)->default('waiting');
            $table->unsignedInteger('tries')->default(0);
            $table->timestamp('try_at')->nullable();
            $table->timestamp('failing_since')->nullable();
            $table->boolean('alerted')->default(false);
            $table->string('last_error', 200)->nullable();
            $table->timestamp('checked_at')->nullable();
            // Since when it lies on this server. Nothing: only the outside store has it.
            $table->timestamp('shelf_at')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->unique(['folder', 'part']);
            $table->index(['status', 'try_at']);
        });
        // What the new apps are sending in parts.
        Schema::create('workspace_chat_uploads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->uuid('upload');
            $table->unsignedBigInteger('size');
            // The stretches that are there: [[from, to], ...], "to" not included.
            $table->text('there');
            // The message that waits for this file.
            $table->unsignedBigInteger('message_seq')->nullable()->index();
            // working: all of it is there and the server prepares it
            $table->string('state', 8)->nullable();
            $table->unsignedTinyInteger('tries')->default(0);
            $table->timestamp('told_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unique(['user_id', 'upload']);
        });
        Schema::create('workspace_chat_storage', function (Blueprint $table) {
            $table->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('gb');
        });
        // Percent of the file that is here, or -1 when it could not be prepared. Nothing: a message like any other.
        Schema::table('workspace_chat_messages', fn (Blueprint $table) => $table->smallInteger('waiting')->nullable());
    }

    public function down(): void
    {
        Schema::table('workspace_chat_messages', fn (Blueprint $table) => $table->dropColumn('waiting'));
        foreach (['storage', 'uploads', 'vault'] as $part) Schema::dropIfExists('workspace_chat_'.$part);
    }
};
