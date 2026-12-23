<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // iPhones that can show reminders in the Dynamic Island and on the Lock Screen.
        Schema::create('live_activity_devices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->char('token_hash', 64)->unique();
            $table->text('token'); // encrypted push-to-start token
            $table->timestamps();
        });
        // One row for each reminder shown on one iPhone. Ended rows stay a while, so nothing is shown twice.
        Schema::create('live_activities', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('device_id'); // no foreign key: a removed device must still be told to end
            $table->unsignedBigInteger('user_id');
            $table->string('reminder', 24); // r<calendar_reminders.id> or t<task_reminders.id>
            $table->dateTime('remind_at');
            $table->text('content'); // what the phone was last told
            $table->text('token')->nullable(); // encrypted update token, sent by the phone after the start
            $table->dateTime('started_at')->index();
            $table->dateTime('ended_at')->nullable()->index();
            $table->timestamps();
            $table->index(['device_id', 'reminder']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('live_activities');
        Schema::dropIfExists('live_activity_devices');
    }
};
