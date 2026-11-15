<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void { Schema::create('task_reminders', function (Blueprint $table) { $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->foreignId('task_id')->constrained()->cascadeOnDelete(); $table->timestamp('remind_at')->index(); $table->timestamps(); $table->unique(['user_id', 'task_id']); }); }
    public function down(): void { Schema::dropIfExists('task_reminders'); }
};
