<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Android phones whose app can show the day's reminders as a card. Older app versions never appear here.
        Schema::create('android_reminder_devices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->char('token_hash', 64)->unique();
            $table->text('token'); // encrypted Firebase token
            $table->text('shown')->nullable(); // what the phone was last told; null = nothing yet
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('android_reminder_devices');
    }
};
