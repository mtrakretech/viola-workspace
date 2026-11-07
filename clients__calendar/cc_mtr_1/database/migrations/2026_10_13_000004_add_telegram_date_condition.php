<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('telegram_configs', fn (Blueprint $table) => $table->string('date_condition', 20)->default('any'));
    }

    public function down(): void
    {
        Schema::table('telegram_configs', fn (Blueprint $table) => $table->dropColumn('date_condition'));
    }
};
