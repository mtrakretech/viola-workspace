<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('workspace_announcements', fn (Blueprint $table) => $table->text('client_logo_url')->nullable());
    }
    public function down(): void
    {
        Schema::table('workspace_announcements', fn (Blueprint $table) => $table->dropColumn('client_logo_url'));
    }
};
