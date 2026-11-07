<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('tasks')->whereNotNull('cgi_date')->orWhereNotNull('cgied_at')->orWhere('cgi_status', '!=', 'pending')
            ->update(['cgi_date' => null, 'cgi_status' => 'pending', 'cgied_at' => null]);
        // Logo files may be shared by other phases; clear the CGI reference only.
        DB::table('clients')->whereNotNull('cgi_logo_path')->update(['cgi_logo_path' => null]);
        DB::table('settings')->whereIn('key', ['calendar_cgi_day_text', 'day_color_cgi'])->delete();
        Cache::forget('setting.calendar_cgi_day_text');
        Cache::forget('setting.day_color_cgi');
        Cache::forget('all_settings');
    }

    public function down(): void
    {
        // Deleted records and phase data cannot be reconstructed.
    }
};
