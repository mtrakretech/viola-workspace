<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('telegram_configs', function (Blueprint $table) {
            $table->boolean('combine_changes')->default(false);
            $table->boolean('notify_date')->default(false);
            $table->boolean('notify_xam')->default(false);
        });
        Schema::table('telegram_events', fn (Blueprint $table) => $table->string('merge_key', 80)->nullable()->index('telegram_event_merge_index'));
    }
    public function down(): void
    {
        Schema::table('telegram_events', function (Blueprint $table) {
            $table->dropIndex('telegram_event_merge_index');
            $table->dropColumn('merge_key');
        });
        Schema::table('telegram_configs', fn (Blueprint $table) => $table->dropColumn(['combine_changes', 'notify_date', 'notify_xam']));
    }
};
