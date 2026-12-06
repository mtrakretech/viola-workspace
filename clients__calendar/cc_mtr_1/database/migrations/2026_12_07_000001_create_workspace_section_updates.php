<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up(): void {
  Schema::create('workspace_section_updates', function(Blueprint $table) {
   $table->id(); $table->string('section',80); $table->unsignedBigInteger('actor_id')->nullable(); $table->unsignedBigInteger('client_id')->nullable(); $table->string('source_key',190)->nullable()->unique(); $table->timestamp('created_at');
   $table->index(['section','id']);
  });
  Schema::create('workspace_section_reads', function(Blueprint $table) {
   $table->unsignedBigInteger('user_id'); $table->string('section',80); $table->unsignedBigInteger('last_id')->default(0); $table->primary(['user_id','section']);
  });
 }
 public function down(): void { Schema::dropIfExists('workspace_section_reads'); Schema::dropIfExists('workspace_section_updates'); }
};
