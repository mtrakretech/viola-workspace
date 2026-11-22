<?php

namespace Database\Seeders;

use App\Models\WorkType;
use Illuminate\Database\Seeder;

class WorkTypeSeeder extends Seeder
{
    public function run(): void
    {
        $types = [
            [
                'name' => 'Design',
                'slug' => 'post',
                'color' => '#FACC15',
                'prepare_bg_color' => '#7C3AED',
                'post_bg_color' => '#059669',
                'icon' => 'image',
                'is_active' => true,
            ],
            [
                'name' => 'Reel',
                'slug' => 'reel',
                'color' => '#EF4444',
                'prepare_bg_color' => '#DB2777',
                'post_bg_color' => '#DC2626',
                'icon' => 'video',
                'is_active' => true,
            ],
            [
                'name' => 'Production Day',
                'slug' => 'production',
                'color' => '#3B82F6',
                'prepare_bg_color' => '#2563EB',
                'post_bg_color' => '#0284C7',
                'icon' => 'camera',
                'is_active' => false,
            ],
            [
                'name' => 'Extra Design',
                'slug' => 'over-post',
                'color' => '#F97316',
                'prepare_bg_color' => '#C2410C',
                'post_bg_color' => '#EA580C',
                'icon' => 'image',
                'is_active' => true,
            ],
            [
                'name' => 'Extra Reel',
                'slug' => 'over-reel',
                'color' => '#FB7185',
                'prepare_bg_color' => '#BE123C',
                'post_bg_color' => '#E11D48',
                'icon' => 'video',
                'is_active' => true,
            ],
        ];

        foreach ($types as $type) {
            WorkType::updateOrCreate(['slug' => $type['slug']], $type);
        }
    }
}
