<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('telegram_deliveries', fn (Blueprint $table) => $table->timestamp('text_sent_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('telegram_deliveries', fn (Blueprint $table) => $table->dropColumn('text_sent_at'));
    }
};
