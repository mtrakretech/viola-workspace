<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Extra videos recorded beyond the package. Kept apart from the client's Reels target.
    public function up(): void
    {
        Schema::table('production_plans', function (Blueprint $table) {
            $table->unsignedInteger('extra_count')->default(0)->after('override_count');
        });
    }

    public function down(): void
    {
        Schema::table('production_plans', function (Blueprint $table) {
            $table->dropColumn('extra_count');
        });
    }
};
