<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_notification_sounds', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->string('path');                       // storage/app/notification-sounds/<id>.wav
            $table->unsignedInteger('duration_ms');
            $table->unsignedInteger('size');
            $table->boolean('is_active')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_notification_sounds');
    }
};
