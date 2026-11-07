<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('work_types')
            ->where('slug', 'production')
            ->update(['is_active' => true]);
    }

    public function down(): void
    {
        DB::table('work_types')
            ->where('slug', 'production')
            ->update(['is_active' => false]);
    }
};
