<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('story_tracks', function (Blueprint $table) {
            $table->id();
            $table->uuid('source_id')->unique();
            $table->string('title', 200);
            $table->string('artist', 200);
            $table->unsignedInteger('seconds');
            $table->string('genres', 200)->default('');
            $table->string('audio_url', 500);
            $table->string('cover_url', 500)->nullable();
            $table->string('page_url', 500);
            $table->string('license', 40);
            $table->string('license_url', 300);
            $table->timestamps();
        });
        Schema::create('story_track_favorites', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('story_track_id')->constrained()->cascadeOnDelete();
            $table->dateTime('created_at');
            $table->primary(['user_id', 'story_track_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('story_track_favorites');
        Schema::dropIfExists('story_tracks');
    }
};
