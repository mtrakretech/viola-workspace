<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('production_entries', function (Blueprint $table) {
            $table->dateTime('recorded_at')->nullable()->change();
        });
    }

    public function down(): void
    {
        if (DB::table('production_entries')->whereNull('recorded_at')->exists()) {
            throw new RuntimeException('Cannot remove nullable recording dates while blank dates exist. No dates have been changed.');
        }
        Schema::table('production_entries', function (Blueprint $table) {
            $table->dateTime('recorded_at')->nullable(false)->change();
        });
    }
};
