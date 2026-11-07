<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::table('production_entry_changes as changes')
            ->join('production_entries as entries', 'entries.id', '=', 'changes.production_entry_id')
            ->join('production_plans as plans', 'plans.id', '=', 'entries.production_plan_id')
            ->join('clients', 'clients.id', '=', 'plans.client_id')
            ->select([
                'changes.id as change_id', 'changes.actor', 'changes.changes', 'changes.created_at',
                'clients.name as client_name', 'plans.month', 'plans.client_id', 'entries.position',
            ])->orderBy('changes.id')->chunk(500, function ($items) {
                foreach ($items as $item) {
                    DB::table('activity_logs')->insert([
                        'user_id' => null,
                        'user_name' => $item->actor,
                        'action' => 'production.entry.updated',
                        'category' => 'production',
                        'description' => mb_substr("Updated {$item->client_name} · XAM {$item->position} · plan {$item->month}", 0, 255),
                        'route_name' => 'production-team.entries',
                        'status_code' => 200,
                        'ip_address' => null,
                        'user_agent' => null,
                        'metadata' => json_encode([
                            'historical' => true,
                            'source_change_id' => $item->change_id,
                            'client_id' => $item->client_id,
                            'client_name' => $item->client_name,
                            'month' => $item->month,
                            'position' => $item->position,
                            'changes' => json_decode($item->changes, true),
                        ], JSON_THROW_ON_ERROR),
                        'created_at' => $item->created_at,
                    ]);
                }
            });
    }

    public function down(): void
    {
        DB::table('activity_logs')->where('action', 'production.entry.updated')
            ->whereJsonContains('metadata->historical', true)->delete();
    }
};
