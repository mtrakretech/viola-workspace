<?php

namespace App\Support;

class CalendarSettings
{
    public static function defaults(): array
    {
        return [
            'calendar_page_title' => 'Calendar',
            'calendar_add_task_text' => 'Add Task',
            'calendar_all_employees_text' => 'All Employees',
            'calendar_prepare_day_text' => 'Preparing Day',
            'calendar_post_day_text' => 'Posting Day',
            'calendar_production_day_text' => 'Production Day',
            'calendar_cgi_day_text' => 'CGI Day',
            'calendar_header_bg_color' => '#071833',
            'calendar_header_border_color' => '#13294B',
            'calendar_month_number_color' => '#F0B90B',
            'calendar_month_name_color' => '#F8FAFC',
            'calendar_year_color' => '#7D8EA8',
            'calendar_filter_bg_color' => '#0C1E3A',
            'calendar_filter_text_color' => '#E2E8F0',
            'calendar_filter_border_color' => '#28446D',
            'calendar_action_button_bg_color' => '#F0B90B',
            'calendar_action_button_text_color' => '#08111F',
            'calendar_action_button_border_color' => '#F0B90B',
            'calendar_legend_chip_bg_color' => '#102341',
            'calendar_legend_chip_text_color' => '#C8D2E4',
            'calendar_legend_chip_border_color' => '#1E3A63',
            'calendar_grid_bg_color' => '#07111E',
            'calendar_grid_border_color' => '#172D4B',
            'calendar_weekday_bg_color' => '#091728',
            'calendar_weekday_text_color' => '#F0B90B',
            'calendar_day_bg_color' => '#071833',
            'calendar_day_hover_bg_color' => '#0C2347',
            'calendar_today_bg_color' => '#112745',
            'calendar_today_badge_bg_color' => '#F0B90B',
            'calendar_today_badge_text_color' => '#08111F',
            'calendar_date_badge_bg_color' => '#192C4A',
            'calendar_date_badge_text_color' => '#F8FAFC',
            'calendar_date_badge_muted_bg_color' => '#0E1A2C',
            'calendar_date_badge_muted_text_color' => '#71819C',
            'calendar_logo_tile_bg_color' => '#0B1A2D',
            'calendar_marker_fallback_text_color' => '#F8FAFC',
            'calendar_day_sheet_bg_color' => '#081423',
            'calendar_day_sheet_border_color' => '#1A3251',
            'calendar_day_sheet_section_bg_color' => '#0C1B30',
            'day_color_prepare' => '#FF4D4F',
            'day_color_post' => '#22C55E',
            'day_color_production' => '#2563EB',
            'day_color_cgi' => '#F97316',
        ];
    }

    public static function textFields(): array
    {
        return [
            [
                'key' => 'calendar_page_title',
                'label' => 'Page Title',
                'description' => 'Shown in the top bar and browser tab for the calendar page.',
                'placeholder' => 'Calendar',
            ],
            [
                'key' => 'calendar_add_task_text',
                'label' => 'Add Task Button',
                'description' => 'Used for the month header primary action.',
                'placeholder' => 'Add Task',
            ],
            [
                'key' => 'calendar_all_employees_text',
                'label' => 'Employee Filter Default',
                'description' => 'Default option text for the employee filter.',
                'placeholder' => 'All Employees',
            ],
            [
                'key' => 'calendar_prepare_day_text',
                'label' => 'Preparing Label',
                'description' => 'Shown in the calendar legend and day sheet heading.',
                'placeholder' => 'Preparing Day',
            ],
            [
                'key' => 'calendar_post_day_text',
                'label' => 'Posting Label',
                'description' => 'Shown in the calendar legend and day sheet heading.',
                'placeholder' => 'Posting Day',
            ],
            [
                'key' => 'calendar_production_day_text',
                'label' => 'Production Label',
                'description' => 'Shown in the calendar legend and day sheet heading.',
                'placeholder' => 'Production Day',
            ],
            [
                'key' => 'calendar_cgi_day_text',
                'label' => 'CGI Label',
                'description' => 'Shown in the calendar legend and day sheet heading.',
                'placeholder' => 'CGI Day',
            ],
        ];
    }

    public static function colorGroups(): array
    {
        return [
            [
                'title' => 'Header',
                'fields' => [
                    [
                        'key' => 'calendar_header_bg_color',
                        'label' => 'Header Panel Background',
                        'description' => 'Background color for the month header card.',
                    ],
                    [
                        'key' => 'calendar_header_border_color',
                        'label' => 'Header Panel Border',
                        'description' => 'Border color for the month header card.',
                    ],
                    [
                        'key' => 'calendar_month_number_color',
                        'label' => 'Month Number',
                        'description' => 'Color of the numeric month text.',
                    ],
                    [
                        'key' => 'calendar_month_name_color',
                        'label' => 'Month Name',
                        'description' => 'Color of the month name text.',
                    ],
                    [
                        'key' => 'calendar_year_color',
                        'label' => 'Year Text',
                        'description' => 'Color of the year next to the month title.',
                    ],
                    [
                        'key' => 'calendar_filter_bg_color',
                        'label' => 'Filter Background',
                        'description' => 'Background color for filter inputs and mobile filter sheet controls.',
                    ],
                    [
                        'key' => 'calendar_filter_text_color',
                        'label' => 'Filter Text',
                        'description' => 'Text color for filter inputs.',
                    ],
                    [
                        'key' => 'calendar_filter_border_color',
                        'label' => 'Filter Border',
                        'description' => 'Border color for filter inputs and filter sheet.',
                    ],
                    [
                        'key' => 'calendar_action_button_bg_color',
                        'label' => 'Action Button Background',
                        'description' => 'Background color for the Add Task button.',
                    ],
                    [
                        'key' => 'calendar_action_button_text_color',
                        'label' => 'Action Button Text',
                        'description' => 'Text color for the Add Task button.',
                    ],
                    [
                        'key' => 'calendar_action_button_border_color',
                        'label' => 'Action Button Border',
                        'description' => 'Border color for the Add Task button.',
                    ],
                ],
            ],
            [
                'title' => 'Legend',
                'fields' => [
                    [
                        'key' => 'calendar_legend_chip_bg_color',
                        'label' => 'Legend Chip Background',
                        'description' => 'Background color for the phase legend chips.',
                    ],
                    [
                        'key' => 'calendar_legend_chip_text_color',
                        'label' => 'Legend Chip Text',
                        'description' => 'Text color for the legend chips.',
                    ],
                    [
                        'key' => 'calendar_legend_chip_border_color',
                        'label' => 'Legend Chip Border',
                        'description' => 'Border color for the legend chips.',
                    ],
                ],
            ],
            [
                'title' => 'Calendar Surface',
                'fields' => [
                    [
                        'key' => 'calendar_grid_bg_color',
                        'label' => 'Calendar Background',
                        'description' => 'Background color behind the desktop grid and mobile day list.',
                    ],
                    [
                        'key' => 'calendar_grid_border_color',
                        'label' => 'Calendar Border',
                        'description' => 'Border color used around the calendar shell and day cards.',
                    ],
                    [
                        'key' => 'calendar_weekday_bg_color',
                        'label' => 'Weekday Header Background',
                        'description' => 'Background color for the desktop weekday row.',
                    ],
                    [
                        'key' => 'calendar_weekday_text_color',
                        'label' => 'Weekday Header Text',
                        'description' => 'Text color for the desktop weekday row.',
                    ],
                    [
                        'key' => 'calendar_day_bg_color',
                        'label' => 'Day Card Background',
                        'description' => 'Background color for active day cards.',
                    ],
                    [
                        'key' => 'calendar_day_hover_bg_color',
                        'label' => 'Day Card Hover',
                        'description' => 'Hover color for day cards.',
                    ],
                    [
                        'key' => 'calendar_today_bg_color',
                        'label' => 'Today Card Background',
                        'description' => 'Background color for today.',
                    ],
                    [
                        'key' => 'calendar_today_badge_bg_color',
                        'label' => 'Today Badge Background',
                        'description' => 'Background color for the date badge on the current day.',
                    ],
                    [
                        'key' => 'calendar_today_badge_text_color',
                        'label' => 'Today Badge Text',
                        'description' => 'Text color for the date badge on the current day.',
                    ],
                    [
                        'key' => 'calendar_date_badge_bg_color',
                        'label' => 'Date Badge Background',
                        'description' => 'Background color for the floating date badge.',
                    ],
                    [
                        'key' => 'calendar_date_badge_text_color',
                        'label' => 'Date Badge Text',
                        'description' => 'Text color for the floating date badge.',
                    ],
                    [
                        'key' => 'calendar_date_badge_muted_bg_color',
                        'label' => 'Muted Date Badge Background',
                        'description' => 'Background color for overflow-month date badges.',
                    ],
                    [
                        'key' => 'calendar_date_badge_muted_text_color',
                        'label' => 'Muted Date Badge Text',
                        'description' => 'Text color for overflow-month date badges.',
                    ],
                    [
                        'key' => 'calendar_logo_tile_bg_color',
                        'label' => 'Logo Tile Background',
                        'description' => 'Background color for fallback logo tiles and logo surfaces inside the day sheet.',
                    ],
                    [
                        'key' => 'calendar_marker_fallback_text_color',
                        'label' => 'Logo Fallback Text',
                        'description' => 'Text color when a client has no valid logo file.',
                    ],
                ],
            ],
            [
                'title' => 'Day Sheet',
                'fields' => [
                    [
                        'key' => 'calendar_day_sheet_bg_color',
                        'label' => 'Sheet Background',
                        'description' => 'Background color for the day detail popup or mobile bottom sheet.',
                    ],
                    [
                        'key' => 'calendar_day_sheet_border_color',
                        'label' => 'Sheet Border',
                        'description' => 'Border color for the day detail popup or mobile bottom sheet.',
                    ],
                    [
                        'key' => 'calendar_day_sheet_section_bg_color',
                        'label' => 'Sheet Section Background',
                        'description' => 'Background color for each phase section inside the day detail view.',
                    ],
                ],
            ],
            [
                'title' => 'Phase Colors',
                'fields' => [
                    [
                        'key' => 'day_color_prepare',
                        'label' => 'Prepare Phase',
                        'description' => 'Primary accent used for preparing occurrences, legend, and status styling.',
                    ],
                    [
                        'key' => 'day_color_post',
                        'label' => 'Post Phase',
                        'description' => 'Primary accent used for posting occurrences, legend, and status styling.',
                    ],
                    [
                        'key' => 'day_color_production',
                        'label' => 'Production Phase',
                        'description' => 'Primary accent used for production occurrences, legend, and status styling.',
                    ],
                    [
                        'key' => 'day_color_cgi',
                        'label' => 'CGI Phase',
                        'description' => 'Primary accent used for CGI occurrences, legend, and status styling.',
                    ],
                ],
            ],
        ];
    }

    public static function editableKeys(): array
    {
        return array_keys(self::defaults());
    }

    public static function legacyKeys(): array
    {
        return [
            'calendar_day_line_text',
            'calendar_both_day_text',
            'calendar_logo_border_text',
            'calendar_post_text',
            'calendar_reel_text',
            'calendar_day_names',
            'calendar_month_names',
            'day_color_both',
            'calendar_logo_border_post',
            'calendar_logo_border_reel',
            'calendar_legend_label_color',
            'calendar_legend_divider_color',
            'calendar_day_number_color',
            'calendar_day_number_muted_color',
            'calendar_marker_bg_color',
            'calendar_day_overflow_bg_color',
            'calendar_day_overflow_text_color',
        ];
    }

    public static function validationRules(): array
    {
        $rules = [];

        foreach (self::editableKeys() as $key) {
            $rules[$key] = str_contains($key, 'color')
                ? ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/']
                : ['nullable', 'string', 'max:255'];
        }

        return $rules;
    }

    public static function seedRows(): array
    {
        return collect(self::defaults())
            ->map(fn (string $value, string $key) => [
                'key' => $key,
                'value' => $value,
                'type' => str_contains($key, 'color') ? 'color' : 'text',
            ])
            ->values()
            ->all();
    }

    public static function schema(): array
    {
        return [
            'defaults' => self::defaults(),
            'textFields' => self::textFields(),
            'colorGroups' => self::colorGroups(),
        ];
    }
}
