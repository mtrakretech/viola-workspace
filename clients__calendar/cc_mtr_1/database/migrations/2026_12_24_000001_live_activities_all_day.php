<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // iOS 16.2 to 17.1: the app itself starts them while it is open; "token" is then only the app's own number for this phone.
        Schema::table('live_activity_devices', fn (Blueprint $table) => $table->boolean('local')->default(false));
        // The person closed it on the phone, so it must not come back for the same time.
        Schema::table('live_activities', fn (Blueprint $table) => $table->boolean('closed')->default(false));
    }

    public function down(): void
    {
        Schema::table('live_activity_devices', fn (Blueprint $table) => $table->dropColumn('local'));
        Schema::table('live_activities', fn (Blueprint $table) => $table->dropColumn('closed'));
    }
};
