<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('telegram_saved_templates', fn (Blueprint $table) => $table->string('type', 16)->default('text'));
        Schema::table('telegram_deliveries', fn (Blueprint $table) => $table->string('template_type', 16)->default('text'));
    }

    public function down(): void
    {
        Schema::table('telegram_deliveries', fn (Blueprint $table) => $table->dropColumn('template_type'));
        Schema::table('telegram_saved_templates', fn (Blueprint $table) => $table->dropColumn('type'));
    }
};
