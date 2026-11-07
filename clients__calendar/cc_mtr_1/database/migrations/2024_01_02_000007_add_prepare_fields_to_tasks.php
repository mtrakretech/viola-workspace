<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->date('prepare_date')->nullable()->after('scheduled_date');
            $table->enum('prepare_status', ['pending', 'completed'])->default('pending')->after('prepare_date');
            $table->timestamp('prepared_at')->nullable()->after('prepare_status');

            $table->index(['prepare_date']);
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['prepare_date']);
            $table->dropColumn(['prepare_date', 'prepare_status', 'prepared_at']);
        });
    }
};
