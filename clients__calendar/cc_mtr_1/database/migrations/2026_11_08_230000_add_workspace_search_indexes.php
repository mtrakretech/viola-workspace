<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::table('clients', fn (Blueprint $table) => $table->index('name', 'workspace_clients_name_search'));
        Schema::table('tasks', fn (Blueprint $table) => $table->index(['client_id', 'user_id', 'scheduled_date'], 'workspace_task_search'));
    }
    public function down(): void {
        Schema::table('clients', fn (Blueprint $table) => $table->dropIndex('workspace_clients_name_search'));
        Schema::table('tasks', fn (Blueprint $table) => $table->dropIndex('workspace_task_search'));
    }
};
