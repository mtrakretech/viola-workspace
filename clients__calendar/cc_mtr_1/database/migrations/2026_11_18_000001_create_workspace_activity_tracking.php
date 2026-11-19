<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('workspace_activity_presence', function (Blueprint $table) {
            $table->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();
        });

        Schema::create('workspace_activity_daily', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('activity_date');
            $table->unsignedInteger('active_seconds')->default(0);
            $table->timestamps();
            $table->unique(['user_id', 'activity_date']);
            $table->index(['activity_date', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_activity_daily');
        Schema::dropIfExists('workspace_activity_presence');
    }
};
