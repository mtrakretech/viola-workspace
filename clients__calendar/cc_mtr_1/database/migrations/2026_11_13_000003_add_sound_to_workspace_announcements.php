<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workspace_announcements', function (Blueprint $table) {
            $table->string('sound', 16)->default('silent');
        });
    }

    public function down(): void
    {
        Schema::table('workspace_announcements', function (Blueprint $table) {
            $table->dropColumn('sound');
        });
    }
};
