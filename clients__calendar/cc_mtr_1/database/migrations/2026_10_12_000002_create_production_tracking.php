<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('production_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->string('month', 7);
            $table->unsignedInteger('source_count');
            $table->unsignedInteger('override_count')->nullable();
            $table->timestamps();
            $table->unique(['client_id', 'month']);
        });
        Schema::create('production_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('production_plan_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('position');
            $table->string('recording_name')->nullable();
            $table->dateTime('recorded_at');
            $table->boolean('editing')->default(false);
            $table->boolean('posted')->default(false);
            $table->text('notes')->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();
            $table->unique(['production_plan_id', 'position']);
        });

        // Introduce the role without changing any existing users or role grants.
        $roleId = DB::table('roles')->where('slug', 'production-team')->value('id');
        if (!$roleId) {
            $roleId = DB::table('roles')->insertGetId([
                'name' => 'Production Team', 'slug' => 'production-team',
                'description' => 'Production-only access: view clients and fill monthly tracking forms.',
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
        foreach (['view-production-team' => 'View Production Team', 'fill-production-team' => 'Fill Production Team Forms'] as $slug => $name) {
            $permissionId = DB::table('permissions')->where('slug', $slug)->value('id');
            if (!$permissionId) {
                $permissionId = DB::table('permissions')->insertGetId([
                    'name' => $name, 'slug' => $slug, 'group' => 'Production Team',
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }
            DB::table('role_permission')->insertOrIgnore(['role_id' => $roleId, 'permission_id' => $permissionId]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('production_entries');
        Schema::dropIfExists('production_plans');
        // Keep role assignments and permissions: rolling back storage must not silently remove user access configuration.
    }
};
