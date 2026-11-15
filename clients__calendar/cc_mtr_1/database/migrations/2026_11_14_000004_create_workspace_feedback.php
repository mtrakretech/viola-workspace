<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void { Schema::create('workspace_feedback', function (Blueprint $table) { $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->unsignedTinyInteger('rating'); $table->text('message')->nullable(); $table->boolean('share_publicly')->default(false); $table->timestamps(); $table->index(['share_publicly', 'created_at']); }); }
    public function down(): void { Schema::dropIfExists('workspace_feedback'); }
};
