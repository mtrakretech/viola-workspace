<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('brief_submissions', function (Blueprint $table) {
            $table->foreignId('client_id')->nullable()->constrained('clients')->nullOnDelete();
        });
        (new \Database\Seeders\WorkspaceReleaseRoleSeeder)->run();
    }
    public function down(): void
    {
        Schema::table('brief_submissions', fn (Blueprint $table) => $table->dropConstrainedForeignId('client_id'));
        // Role grants intentionally remain: rollback must not revoke live access.
    }
};
