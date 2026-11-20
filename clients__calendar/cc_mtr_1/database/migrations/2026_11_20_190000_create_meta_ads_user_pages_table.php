<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::create('meta_ads_user_pages', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('page_id');
            $table->string('instagram_id')->nullable();
            $table->primary(['user_id', 'page_id']);
        });
    }
    public function down(): void { Schema::dropIfExists('meta_ads_user_pages'); }
};
