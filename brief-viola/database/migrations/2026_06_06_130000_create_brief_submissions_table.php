<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('brief_submissions', function (Blueprint $table) {
            $table->id();
            $table->string('status')->default('draft')->index();
            $table->string('draft_token', 80)->unique();
            $table->unsignedTinyInteger('current_section')->default(1);
            $table->string('business_name')->nullable()->index();
            $table->string('industry')->nullable()->index();
            $table->string('website')->nullable();
            $table->string('phone')->nullable();
            $table->string('email')->nullable()->index();
            $table->json('data')->nullable();
            $table->timestamp('submitted_at')->nullable()->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('brief_submissions');
    }
};
