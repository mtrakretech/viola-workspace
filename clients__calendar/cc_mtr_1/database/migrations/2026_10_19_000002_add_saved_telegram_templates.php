<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('telegram_saved_templates', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->unique();
            $table->text('template');
            $table->string('direction', 3)->default('ltr');
            $table->timestamps();
        });

        Schema::table('telegram_destinations', function (Blueprint $table) {
            $table->foreignId('telegram_saved_template_id')->nullable()->after('thread_id')
                ->constrained('telegram_saved_templates')->nullOnDelete();
        });

        Schema::table('telegram_deliveries', function (Blueprint $table) {
            $table->text('message_template')->nullable()->after('thread_id');
            $table->string('message_direction', 3)->nullable()->after('message_template');
        });
    }

    public function down(): void
    {
        Schema::table('telegram_deliveries', fn (Blueprint $table) => $table->dropColumn(['message_template', 'message_direction']));
        Schema::table('telegram_destinations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('telegram_saved_template_id');
        });
        Schema::dropIfExists('telegram_saved_templates');
    }
};
