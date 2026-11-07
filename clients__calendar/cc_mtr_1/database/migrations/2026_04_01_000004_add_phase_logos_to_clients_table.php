<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->string('prepare_logo_path')->nullable()->after('logo_path');
            $table->string('post_logo_path')->nullable()->after('prepare_logo_path');
            $table->string('production_logo_path')->nullable()->after('post_logo_path');
        });

        DB::table('clients')
            ->whereNotNull('logo_path')
            ->where(function ($query) {
                $query->whereNull('prepare_logo_path')
                    ->orWhereNull('post_logo_path')
                    ->orWhereNull('production_logo_path');
            })
            ->orderBy('id')
            ->chunkById(100, function ($clients) {
                foreach ($clients as $client) {
                    $fallback = $client->logo_path;

                    DB::table('clients')
                        ->where('id', $client->id)
                        ->update([
                            'prepare_logo_path' => $client->prepare_logo_path ?: $fallback,
                            'post_logo_path' => $client->post_logo_path ?: $fallback,
                            'production_logo_path' => $client->production_logo_path ?: $fallback,
                        ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn([
                'prepare_logo_path',
                'post_logo_path',
                'production_logo_path',
            ]);
        });
    }
};
