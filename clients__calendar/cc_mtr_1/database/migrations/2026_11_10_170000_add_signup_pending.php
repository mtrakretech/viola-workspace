<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up(): void { Schema::table('users',fn(Blueprint $t)=>$t->boolean('signup_pending')->default(false)); }
 public function down(): void { Schema::table('users',fn(Blueprint $t)=>$t->dropColumn('signup_pending')); }
};
