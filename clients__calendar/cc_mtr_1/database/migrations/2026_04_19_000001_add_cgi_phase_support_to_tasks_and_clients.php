<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->date('cgi_date')->nullable()->after('production_date');
            $table->enum('cgi_status', ['pending', 'completed'])->default('pending')->after('production_status');
            $table->timestamp('cgied_at')->nullable()->after('produced_at');
            $table->index(['cgi_date']);
        });

        Schema::table('clients', function (Blueprint $table) {
            $table->string('cgi_logo_path')->nullable()->after('production_logo_path');
        });

        DB::table('clients')
            ->whereNull('cgi_logo_path')
            ->orderBy('id')
            ->chunkById(100, function ($clients) {
                foreach ($clients as $client) {
                    $fallback = $client->logo_path
                        ?: $client->post_logo_path
                        ?: $client->prepare_logo_path
                        ?: $client->production_logo_path;

                    if (! $fallback) {
                        continue;
                    }

                    DB::table('clients')
                        ->where('id', $client->id)
                        ->update([
                            'cgi_logo_path' => $fallback,
                        ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['cgi_date']);
            $table->dropColumn(['cgi_date', 'cgi_status', 'cgied_at']);
        });

        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn(['cgi_logo_path']);
        });
    }
};
