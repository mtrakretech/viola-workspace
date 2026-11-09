<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('spaces', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->timestamps();
        });
        Schema::table('space_nodes', function (Blueprint $table) {
            $table->foreignId('space_id')->nullable()->constrained()->cascadeOnDelete();
        });
        foreach (DB::table('space_nodes')->select('client_id')->distinct()->get() as $row) {
            $name = DB::table('clients')->where('id', $row->client_id)->value('name') ?: 'Client';
            $id = DB::table('spaces')->insertGetId(['name' => $name.' Space', 'created_at' => now(), 'updated_at' => now()]);
            DB::table('space_nodes')->where('client_id', $row->client_id)->update(['space_id' => $id]);
        }
        Schema::table('space_nodes', function (Blueprint $table) { $table->foreignId('client_id')->nullable()->change(); });
    }
    public function down(): void {
        throw new \RuntimeException('Independent Spaces cannot be rolled back without losing data.');
    }
};
