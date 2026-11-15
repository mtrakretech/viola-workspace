<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void { Schema::create('workspace_contact_requests', function (Blueprint $table) { $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->string('name', 120); $table->string('email', 255); $table->text('message'); $table->timestamps(); }); }
    public function down(): void { Schema::dropIfExists('workspace_contact_requests'); }
};
