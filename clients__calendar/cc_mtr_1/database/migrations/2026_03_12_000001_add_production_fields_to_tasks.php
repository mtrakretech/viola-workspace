<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->date('production_date')->nullable()->after('prepare_date');
            $table->enum('production_status', ['pending', 'completed'])->default('pending')->after('prepare_status');
            $table->timestamp('produced_at')->nullable()->after('prepared_at');
            $table->index(['production_date']);
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['production_date']);
            $table->dropColumn(['production_date', 'production_status', 'produced_at']);
        });
    }
};
