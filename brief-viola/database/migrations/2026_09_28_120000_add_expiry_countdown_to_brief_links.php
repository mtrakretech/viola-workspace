<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('brief_links', function (Blueprint $table): void {
            // Existing invitations keep their current appearance unless an admin opts in.
            $table->boolean('show_expiry_countdown')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('brief_links', function (Blueprint $table): void {
            $table->dropColumn('show_expiry_countdown');
        });
    }
};
