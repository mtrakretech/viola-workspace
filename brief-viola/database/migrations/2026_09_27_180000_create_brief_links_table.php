<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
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

            $table->index(['brief_submission_id', 'revoked_at']);
        });

        // Import the existing resume URLs as unprotected, non-expiring legacy links.
        // Their tokens and routes remain valid unless an administrator edits or revokes them.
        DB::table('brief_submissions')
            ->select(['id', 'draft_token', 'created_at'])
            ->orderBy('id')
            ->get()
            ->each(function (object $submission): void {
                $token = (string) $submission->draft_token;

                if ($token === '') {
                    return;
                }

                DB::table('brief_links')->insert([
                    'brief_submission_id' => $submission->id,
                    'label' => 'Existing link',
                    'token_hash' => hash('sha256', $token),
                    'token_encrypted' => Crypt::encryptString($token),
                    'access_mode' => 'none',
                    'allow_edit_after_submit' => true,
                    'is_legacy' => true,
                    'auth_version' => 1,
                    'access_count' => 0,
                    'created_at' => $submission->created_at ?? now('UTC'),
                    'updated_at' => $submission->created_at ?? now('UTC'),
                ]);
            });
    }

    public function down(): void
    {
        Schema::dropIfExists('brief_links');
    }
};
