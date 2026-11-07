<?php

namespace Database\Seeders;

use App\Models\Setting;
use App\Support\CalendarSettings;
use Illuminate\Database\Seeder;

class SettingSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            ['key' => 'app_name', 'value' => 'Viola Calendar', 'type' => 'text'],
            ['key' => 'app_tagline', 'value' => 'Marketing and Technology Agency', 'type' => 'text'],
            ['key' => 'logo', 'value' => null, 'type' => 'image'],
            ['key' => 'footer_text', 'value' => '© {year} Viola Marketing and Technology Agency. All rights reserved.', 'type' => 'text'],
            ['key' => 'primary_color', 'value' => '#2563EB', 'type' => 'color'],
            ['key' => 'secondary_color', 'value' => '#1E40AF', 'type' => 'color'],
        ];

        $settings = array_merge($settings, CalendarSettings::seedRows());

        foreach ($settings as $setting) {
            Setting::firstOrCreate(['key' => $setting['key']], $setting);
        }
    }
}
