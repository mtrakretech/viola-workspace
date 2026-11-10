<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up(): void { Schema::create('workspace_mail_settings', function(Blueprint $t) { $t->id(); $t->text('encrypted_data'); }); }
 public function down(): void { Schema::dropIfExists('workspace_mail_settings'); }
};
