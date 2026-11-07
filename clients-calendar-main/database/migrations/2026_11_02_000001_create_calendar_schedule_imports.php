<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('calendar_schedule_imports', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('source_filename', 255);
            $table->char('target_month', 7);
            $table->unsignedSmallInteger('created_count')->default(0);
            $table->unsignedSmallInteger('skipped_count')->default(0);
            $table->unsignedSmallInteger('removed_count')->nullable();
            $table->timestamp('removed_at')->nullable();
            $table->timestamps();

            $table->index(['created_by', 'created_at']);
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->foreignUuid('schedule_import_id')
                ->nullable()
                ->after('created_by')
                ->constrained('calendar_schedule_imports')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropForeign(['schedule_import_id']);
            $table->dropColumn('schedule_import_id');
        });

        Schema::dropIfExists('calendar_schedule_imports');
    }
};
