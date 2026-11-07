<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('telegram_configs', function (Blueprint $table) {
            $table->text('message_template')->nullable();
            $table->boolean('silent')->default(false);
            $table->boolean('disable_link_preview')->default(true);
        });
    }
    public function down(): void
    {
        Schema::table('telegram_configs', fn (Blueprint $table) => $table->dropColumn(['message_template', 'silent', 'disable_link_preview']));
    }
};
