<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up(): void { Schema::table('users', function (Blueprint $table) { $table->string('username',40)->nullable()->unique(); $table->string('job_title',120)->nullable(); $table->string('phone',40)->nullable(); }); }
 public function down(): void { Schema::table('users', fn(Blueprint $table) => $table->dropColumn(['username','job_title','phone'])); }
};
