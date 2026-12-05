<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('workspace_support_threads', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
            $table->string('topic', 24);
            $table->string('language', 3);
            $table->boolean('approved')->default(false);
            $table->timestamps();
        });
        Schema::create('workspace_support_participants', function (Blueprint $table) {
            $table->foreignUuid('thread_id')->constrained('workspace_support_threads')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['thread_id', 'user_id']);
        });
        Schema::create('workspace_support_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('thread_id')->constrained('workspace_support_threads')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('body');
            $table->timestamp('created_at');
            $table->index(['thread_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_support_messages');
        Schema::dropIfExists('workspace_support_participants');
        Schema::dropIfExists('workspace_support_threads');
    }
};
