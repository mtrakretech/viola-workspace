<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('workspace_attendance_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('kind', 20);
            $table->string('status', 20)->default('pending');
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->string('punch_at', 19)->nullable();
            $table->string('employee_id', 100)->nullable();
            $table->foreignId('reviewer_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });
        Schema::create('workspace_attendance_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('request_id')->constrained('workspace_attendance_requests')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->text('body');
            $table->timestamp('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_attendance_messages');
        Schema::dropIfExists('workspace_attendance_requests');
    }
};
