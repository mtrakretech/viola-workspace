<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('brief_submissions', function (Blueprint $table): void {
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

        Schema::create('brief_attachments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('brief_submission_id')->constrained()->cascadeOnDelete();
            $table->string('field_key')->index();
            $table->string('disk')->default('public');
            $table->string('path');
            $table->string('original_name');
            $table->string('mime_type')->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->timestamps();
        });

        Schema::create('brief_links', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('brief_submission_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('label', 100)->default('Client link');
            $table->char('token_hash', 64)->unique();
            $table->text('token_encrypted');
            $table->string('custom_slug', 80)->nullable()->unique();
            $table->string('access_mode', 16)->default('none');
            $table->string('access_code_hash')->nullable();
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamp('revoked_at')->nullable()->index();
            $table->boolean('allow_edit_after_submit')->default(true);
            $table->boolean('is_legacy')->default(false);
            $table->unsignedInteger('auth_version')->default(1);
            $table->timestamp('last_accessed_at')->nullable();
            $table->unsignedInteger('access_count')->default(0);
            $table->timestamps();
            $table->boolean('show_expiry_countdown')->default(false);
            $table->index(['brief_submission_id', 'revoked_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('brief_links');
        Schema::dropIfExists('brief_attachments');
        Schema::dropIfExists('brief_submissions');
    }
};
