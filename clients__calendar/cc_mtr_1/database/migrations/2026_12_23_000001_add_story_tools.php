<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stories', function (Blueprint $table) {
            $table->json('extras')->nullable();              // stickers, drawing, tagged names (App\Support\StoryExtras)
            $table->string('audio')->nullable();             // sound beside a photo or text; a video has it mixed in
            $table->unsignedBigInteger('source_story_id')->nullable()->index(); // the story this one was added from
        });
        Schema::create('story_mentions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('story_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->dateTime('notified_at')->nullable();
            $table->unique(['story_id', 'user_id']);
        });
        Schema::create('story_answers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('story_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('sticker', 12);
            $table->unsignedTinyInteger('choice')->nullable();
            $table->string('body', 300)->nullable();
            $table->dateTime('created_at');
            $table->unique(['story_id', 'user_id', 'sticker']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('story_answers');
        Schema::dropIfExists('story_mentions');
        Schema::table('stories', fn (Blueprint $table) => $table->dropColumn(['extras', 'audio', 'source_story_id']));
    }
};
