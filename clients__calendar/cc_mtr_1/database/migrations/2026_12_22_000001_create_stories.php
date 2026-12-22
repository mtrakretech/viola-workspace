<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10);                      // photo, video, text
            $table->string('status', 12)->default('ready');  // ready, preparing, failed
            // Not called "path" or "file": the activity log copies files named by such columns.
            $table->string('media')->nullable();
            $table->string('poster')->nullable();
            $table->string('caption', 700)->nullable();
            $table->string('background', 20)->nullable();
            $table->unsignedInteger('duration_ms')->nullable();
            $table->json('audience');
            $table->boolean('hidden')->default(false);
            $table->dateTime('expires_at')->index();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
        // scope: team, clients (the two defaults, subject 0), role, user.
        Schema::create('story_rules', function (Blueprint $table) {
            $table->id();
            $table->string('scope', 10);
            $table->unsignedBigInteger('subject_id')->default(0);
            $table->unsignedInteger('position')->default(0);
            $table->json('permissions');
            $table->timestamps();
            $table->unique(['scope', 'subject_id']);
        });
        Schema::create('story_views', function (Blueprint $table) {
            $table->id();
            $table->foreignId('story_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->dateTime('first_seen_at');
            $table->dateTime('last_seen_at');
            $table->unsignedInteger('watched_ms')->default(0);
            $table->unsignedInteger('plays')->default(0);
            $table->boolean('finished')->default(false);
            $table->string('emoji', 32)->nullable();
            $table->unique(['story_id', 'user_id']);
        });
        Schema::create('story_replies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('story_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('body', 1000);
            $table->dateTime('read_at')->nullable();
            $table->dateTime('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('story_replies');
        Schema::dropIfExists('story_views');
        Schema::dropIfExists('story_rules');
        Schema::dropIfExists('stories');
    }
};
