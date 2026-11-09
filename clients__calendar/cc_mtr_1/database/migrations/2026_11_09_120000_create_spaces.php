<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('space_nodes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->foreignId('task_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 10);
            $table->text('content')->nullable();
            $table->string('file_name')->nullable();
            $table->string('file_path')->nullable();
            $table->integer('x')->default(40);
            $table->integer('y')->default(40);
            $table->timestamps();
        });
        if (! DB::table('roles')->where('slug', 'content-writer')->exists()) {
            DB::table('roles')->insert(['name' => 'Content Writer', 'slug' => 'content-writer', 'description' => 'Can edit client Spaces', 'created_at' => now(), 'updated_at' => now()]);
        }
    }
    public function down(): void { Schema::dropIfExists('space_nodes'); }
};
