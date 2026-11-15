<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('roles')->insertOrIgnore(['slug' => 'designer', 'name' => 'Designer', 'description' => 'Assigned clients and Calendar post completion']);
        Schema::table('clients', fn (Blueprint $table) => $table->string('report_studio_id')->nullable()->unique());
        Schema::create('workspace_client_assignments', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->primary(['user_id', 'client_id']);
        });
        Schema::create('workspace_client_assets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->string('category', 24);
            $table->string('name');
            $table->string('path');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_client_assets');
        Schema::dropIfExists('workspace_client_assignments');
        Schema::table('clients', function (Blueprint $table) {
            $table->dropUnique(['report_studio_id']);
            $table->dropColumn('report_studio_id');
        });
    }
};
