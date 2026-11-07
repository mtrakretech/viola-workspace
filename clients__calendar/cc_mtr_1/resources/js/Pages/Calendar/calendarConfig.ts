import { Client, Task, WorkType } from '@/types';

export const DEFAULT_MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DEFAULT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface CalendarSettings {
    calendar_page_title: string;
    calendar_add_task_text: string;
    calendar_all_employees_text: string;
    calendar_prepare_day_text: string;
    calendar_post_day_text: string;
    calendar_production_day_text: string;
    calendar_cgi_day_text: string;
    calendar_header_bg_color: string;
    calendar_header_border_color: string;
    calendar_month_number_color: string;
    calendar_month_name_color: string;
    calendar_year_color: string;
    calendar_filter_bg_color: string;
    calendar_filter_text_color: string;
    calendar_filter_border_color: string;
    calendar_action_button_bg_color: string;
    calendar_action_button_text_color: string;
    calendar_action_button_border_color: string;
    calendar_legend_chip_bg_color: string;
    calendar_legend_chip_text_color: string;
    calendar_legend_chip_border_color: string;
    calendar_grid_bg_color: string;
    calendar_grid_border_color: string;
    calendar_weekday_bg_color: string;
    calendar_weekday_text_color: string;
    calendar_day_bg_color: string;
    calendar_day_hover_bg_color: string;
    calendar_today_bg_color: string;
    calendar_today_badge_bg_color: string;
    calendar_today_badge_text_color: string;
    calendar_date_badge_bg_color: string;
    calendar_date_badge_text_color: string;
    calendar_date_badge_muted_bg_color: string;
    calendar_date_badge_muted_text_color: string;
    calendar_logo_tile_bg_color: string;
    calendar_marker_fallback_text_color: string;
    calendar_day_sheet_bg_color: string;
    calendar_day_sheet_border_color: string;
    calendar_day_sheet_section_bg_color: string;
    day_color_prepare: string;
    day_color_post: string;
    day_color_production: string;
    day_color_cgi: string;
}
export type CalendarPhase = 'prepare' | 'post' | 'production' | 'cgi';

export type CalendarOccurrence = {
    occurrence_key: string;
    task_id: number;
    calendar_date: string;
    calendar_phase: CalendarPhase;
    phase_status: 'pending' | 'completed';
    client?: Pick<Client, 'id' | 'name'> | null;
    client_logo_url?: string | null;
    user?: { id: number; name: string } | null;
    work_type?: Pick<WorkType, 'id' | 'name' | 'slug' | 'color'> | null;
};

export type DayTaskGroups = {
    prepare: Task[];
    post: Task[];
    production: Task[];
    cgi: Task[];
};

export const EMPTY_DAY_GROUPS: DayTaskGroups = {
    prepare: [],
    post: [],
    production: [],
    cgi: [],
};

export function buildCalendarDays(month: number, year: number) {
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const startDow = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    const days: Array<{ date: number; month: number; year: number; key: string; isCurrentMonth: boolean }> = [];

    const prevMonth = new Date(year, month - 1, 0);
    for (let index = startDow - 1; index >= 0; index--) {
        const date = prevMonth.getDate() - index;
        const paddedMonth = month - 1 === 0 ? 12 : month - 1;
        const paddedYear = month - 1 === 0 ? year - 1 : year;
        days.push({
            date,
            month: paddedMonth,
            year: paddedYear,
            key: `${paddedYear}-${String(paddedMonth).padStart(2, '0')}-${String(date).padStart(2, '0')}`,
            isCurrentMonth: false,
        });
    }

    for (let date = 1; date <= daysInMonth; date++) {
        days.push({
            date,
            month,
            year,
            key: `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`,
            isCurrentMonth: true,
        });
    }

    const remaining = 42 - days.length;
    for (let date = 1; date <= remaining; date++) {
        const paddedMonth = month + 1 > 12 ? 1 : month + 1;
        const paddedYear = month + 1 > 12 ? year + 1 : year;
        days.push({
            date,
            month: paddedMonth,
            year: paddedYear,
            key: `${paddedYear}-${String(paddedMonth).padStart(2, '0')}-${String(date).padStart(2, '0')}`,
            isCurrentMonth: false,
        });
    }

    return days;
}

export function getPhaseColor(phase: CalendarPhase, settings: CalendarSettings) {
    if (phase === 'prepare') {
        return settings.day_color_prepare;
    }

    if (phase === 'production') {
        return settings.day_color_production;
    }

    if (phase === 'cgi') {
        return settings.day_color_cgi;
    }

    return settings.day_color_post;
}

export function getPhaseLabel(phase: CalendarPhase) {
    if (phase === 'prepare') {
        return 'Preparing';
    }

    if (phase === 'production') {
        return 'Production';
    }

    if (phase === 'cgi') {
        return 'CGI';
    }

    return 'Posting';
}

export function getPhaseShortLabel(phase: CalendarPhase) {
    if (phase === 'prepare') {
        return 'Prep';
    }

    if (phase === 'production') {
        return 'Prod';
    }

    if (phase === 'cgi') {
        return 'CGI';
    }

    return 'Post';
}

export function getUniquePhases(occurrences: CalendarOccurrence[]) {
    return Array.from(new Set(occurrences.map(occurrence => occurrence.calendar_phase)));
}

export function formatDateNice(dateStr: string, monthNames = DEFAULT_MONTH_NAMES, dayNames = DEFAULT_DAY_NAMES) {
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return `${dayNames[date.getDay()]} ${day} ${monthNames[month - 1]} ${year}`;
}
