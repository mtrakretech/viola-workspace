<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void { Schema::table('space_nodes', fn (Blueprint $table) => $table->string('wire_color', 7)->default('#a78bfa')); }
    public function down(): void { Schema::table('space_nodes', fn (Blueprint $table) => $table->dropColumn('wire_color')); }
};
