<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('telegram_configs')) Schema::create('telegram_configs', function (Blueprint $table) {
            $table->id();
            $table->boolean('enabled')->default(false);
            $table->text('bot_token')->nullable();
            $table->string('bot_username')->nullable();
            $table->json('rules')->nullable();
            $table->unsignedTinyInteger('max_attempts')->default(5);
            $table->unsignedInteger('delay_seconds')->default(60);
            $table->timestamp('worker_heartbeat')->nullable();
            $table->timestamps();
        });
        DB::table('telegram_configs')->insertOrIgnore(['id' => 1, 'enabled' => false, 'rules' => json_encode(['editing' => 'both', 'posted' => 'both', 'cancelled' => 'both']), 'max_attempts' => 5, 'created_at' => now(), 'updated_at' => now()]);
        if (!Schema::hasTable('telegram_destinations')) Schema::create('telegram_destinations', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('type', 20);
            $table->string('chat_id', 80);
            $table->unsignedBigInteger('thread_id')->default(0);
            $table->boolean('enabled')->default(true);
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['chat_id', 'thread_id']);
        });
        if (!Schema::hasTable('telegram_events')) Schema::create('telegram_events', function (Blueprint $table) {
            $table->id();
            $table->string('kind')->default('production');
            $table->json('payload');
            $table->timestamps();
        });
        if (!Schema::hasTable('telegram_deliveries')) Schema::create('telegram_deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('telegram_event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('telegram_destination_id')->constrained();
            $table->string('destination_name', 100);
            $table->string('chat_id', 80);
            $table->unsignedBigInteger('thread_id')->nullable();
            $table->string('status', 20)->default('pending');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('available_at')->nullable();
            $table->timestamp('claimed_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->string('last_error', 200)->nullable();
            $table->timestamps();
        });
        if (!Schema::hasIndex('telegram_deliveries', 'telegram_delivery_event_dest_unique')) {
            Schema::table('telegram_deliveries', fn (Blueprint $table) => $table->unique(['telegram_event_id', 'telegram_destination_id'], 'telegram_delivery_event_dest_unique'));
        }
        if (!Schema::hasIndex('telegram_deliveries', 'telegram_delivery_due_index')) {
            Schema::table('telegram_deliveries', fn (Blueprint $table) => $table->index(['status', 'available_at'], 'telegram_delivery_due_index'));
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('telegram_deliveries');
        Schema::dropIfExists('telegram_events');
        Schema::dropIfExists('telegram_destinations');
        Schema::dropIfExists('telegram_configs');
    }
};
