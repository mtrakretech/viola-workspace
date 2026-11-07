<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_monthly_targets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->string('month', 7);
            $table->unsignedInteger('reels')->default(0);
            $table->unsignedInteger('posts')->default(0);
            $table->unsignedInteger('stories')->default(0);
            $table->timestamps();
            $table->unique(['client_id', 'month']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_monthly_targets');
    }
};
