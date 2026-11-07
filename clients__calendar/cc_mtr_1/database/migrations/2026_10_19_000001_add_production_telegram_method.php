<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('telegram_configs', function (Blueprint $table) {
            $table->string('notification_method', 20)->default('existing');
            $table->json('production_destination_ids')->nullable();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->json('telegram_usernames')->nullable();
        });

        Schema::table('production_entries', function (Blueprint $table) {
            $table->dateTime('editing_at')->nullable();
            $table->dateTime('posted_at')->nullable();
            $table->dateTime('cancelled_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('production_entries', fn (Blueprint $table) => $table->dropColumn(['editing_at', 'posted_at', 'cancelled_at']));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('telegram_usernames'));
        Schema::table('telegram_configs', fn (Blueprint $table) => $table->dropColumn(['notification_method', 'production_destination_ids']));
    }
};
