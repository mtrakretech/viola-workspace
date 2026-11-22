<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Legacy slugs remain stable for imports, quotas, integrations and publishing phases.
        foreach (['post' => 'Design', 'over-post' => 'Extra Design', 'over-reel' => 'Extra Reel'] as $slug => $name) {
            DB::table('work_types')->where('slug', $slug)->update(['name' => $name]);
        }
    }

    public function down(): void
    {
        foreach (['post' => 'Post', 'over-post' => 'Over Post', 'over-reel' => 'Over Reel'] as $slug => $name) {
            DB::table('work_types')->where('slug', $slug)->update(['name' => $name]);
        }
    }
};
