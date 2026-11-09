<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('space_connections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('source_id')->constrained('space_nodes')->cascadeOnDelete();
            $table->foreignId('target_id')->constrained('space_nodes')->cascadeOnDelete();
            $table->unique(['source_id', 'target_id']);
        });
    }
    public function down(): void { Schema::dropIfExists('space_connections'); }
};
