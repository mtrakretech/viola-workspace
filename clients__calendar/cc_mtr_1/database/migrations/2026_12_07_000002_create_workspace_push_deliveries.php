<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up(): void { Schema::create('workspace_push_deliveries',function(Blueprint $table){
  $table->id();$table->unsignedBigInteger('device_id');$table->unsignedBigInteger('announcement_id')->nullable();$table->string('platform',20);$table->string('status',20);$table->unsignedSmallInteger('http_status')->nullable();$table->unsignedInteger('duration_ms');$table->timestamp('created_at');$table->index(['created_at','platform','status']);
 });}
 public function down():void{Schema::dropIfExists('workspace_push_deliveries');}
};
