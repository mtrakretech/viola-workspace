<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void { Schema::table('production_entry_changes', fn (Blueprint $table) => $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete()); }
    public function down(): void { Schema::table('production_entry_changes', fn (Blueprint $table) => $table->dropConstrainedForeignId('actor_id')); }
};
