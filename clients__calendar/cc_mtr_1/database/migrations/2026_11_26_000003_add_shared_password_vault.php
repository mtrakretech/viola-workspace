<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('workspace_passwords', fn (Blueprint $table) => $table->boolean('is_team_shared')->default(false)->index());
        // Publish the two administrators' existing team accounts; retain other users' private rows.
        $administrators = DB::table('users')->join('user_role', 'users.id', '=', 'user_role.user_id')
            ->join('roles', 'roles.id', '=', 'user_role.role_id')->where('roles.slug', 'super-admin')
            ->whereIn('users.email', ['admin@viola.com', 'shh4bb@gmail.com'])->pluck('users.id');
        DB::table('workspace_passwords')->whereIn('user_id', $administrators)->update(['is_team_shared' => true]);
    }

    public function down(): void
    {
        Schema::table('workspace_passwords', fn (Blueprint $table) => $table->dropColumn('is_team_shared'));
    }
};
