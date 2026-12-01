<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::table('calendar_reminders', function (Blueprint $table) {
            $table->unsignedBigInteger('client_id')->nullable()->change();
            $table->string('subject_name', 200)->nullable();
            $table->uuid('group_id')->nullable()->index();
        });
    }
    public function down(): void {
        Schema::table('calendar_reminders', function (Blueprint $table) { $table->dropColumn(['subject_name', 'group_id']); });
    }
};
