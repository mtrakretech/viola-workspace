<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reminder_history', function (Blueprint $table) {
            $table->id();
            $table->string('status', 10); // done, removed or sent
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->string('subject_name', 200)->nullable();
            $table->string('note', 1000)->default('');
            $table->dateTime('remind_at');
            $table->dateTime('set_at')->nullable();
            $table->dateTime('closed_at');
            $table->index(['user_id', 'closed_at']);
            $table->index(['created_by', 'closed_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reminder_history');
    }
};
