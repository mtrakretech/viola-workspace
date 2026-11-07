<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('production_entries', fn (Blueprint $table) => $table->dateTime('xam_changed_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('production_entries', fn (Blueprint $table) => $table->dropColumn('xam_changed_at'));
    }
};
