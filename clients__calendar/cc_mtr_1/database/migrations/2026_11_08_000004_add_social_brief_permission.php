<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::table('permissions')->updateOrInsert(
            ['slug' => 'manage-social-briefs'],
            ['name' => 'Manage Social Media Briefs', 'group' => 'Social Media Brief', 'description' => 'Create links and manage client submissions.', 'created_at' => now(), 'updated_at' => now()]
        );
    }

    public function down(): void
    {
        DB::table('permissions')->where('slug', 'manage-social-briefs')->delete();
    }
};
