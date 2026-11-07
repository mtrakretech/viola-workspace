<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->unsignedInteger('monthly_reels')->default(0);
            $table->unsignedInteger('monthly_posts')->default(0);
            $table->unsignedInteger('monthly_stories')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn(['monthly_reels', 'monthly_posts', 'monthly_stories']);
        });
    }
};
