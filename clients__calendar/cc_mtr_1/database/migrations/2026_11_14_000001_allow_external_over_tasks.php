<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void { Schema::table('tasks', function (Blueprint $table) { $table->foreignId('client_id')->nullable()->change(); $table->string('external_name')->nullable(); }); }
    public function down(): void {
        if (DB::table('tasks')->whereNull('client_id')->exists()) throw new RuntimeException('Assign clients to external tasks before rolling back.');
        Schema::table('tasks', function (Blueprint $table) { $table->dropColumn('external_name'); $table->foreignId('client_id')->nullable(false)->change(); });
    }
};
