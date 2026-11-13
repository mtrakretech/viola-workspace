<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_push_keys', function (Blueprint $table) {
            $table->unsignedTinyInteger('id')->primary();
            $table->string('public_key');
            $table->text('private_key');
            $table->string('subject');
        });

        Schema::create('workspace_push_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('endpoint_hash', 64)->unique();
            $table->text('subscription');
            $table->timestamps();
        });

        Schema::table('workspace_announcements', function (Blueprint $table) {
            $table->uuid('request_id')->nullable();
            $table->unique(['created_by', 'request_id']);
        });
    }

    public function down(): void
    {
        Schema::table('workspace_announcements', function (Blueprint $table) {
            $table->dropUnique(['created_by', 'request_id']);
            $table->dropColumn('request_id');
        });
        Schema::dropIfExists('workspace_push_subscriptions');
        Schema::dropIfExists('workspace_push_keys');
    }
};
