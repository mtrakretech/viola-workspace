<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->string('main_logo_path')->nullable()->after('logo_path');
            $table->string('print_primary_color', 7)->default('#0F3F35')->after('cgi_logo_path');
            $table->string('print_accent_color', 7)->default('#FFD22E')->after('print_primary_color');
            $table->string('print_reel_color', 7)->default('#FF3366')->after('print_accent_color');
        });
    }

    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn([
                'main_logo_path',
                'print_primary_color',
                'print_accent_color',
                'print_reel_color',
            ]);
        });
    }
};
