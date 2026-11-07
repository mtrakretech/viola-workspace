<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_types', function (Blueprint $table) {
            $table->string('prepare_bg_color', 7)->default('#8B5CF6')->after('color');
            $table->string('post_bg_color', 7)->default('#10B981')->after('prepare_bg_color');
        });
    }

    public function down(): void
    {
        Schema::table('work_types', function (Blueprint $table) {
            $table->dropColumn(['prepare_bg_color', 'post_bg_color']);
        });
    }
};
