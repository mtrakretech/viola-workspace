import { Client } from '@/types';
import { CalendarOccurrence, DEFAULT_MONTH_NAMES, buildCalendarDays } from './calendarConfig';
import { type CSSProperties, useMemo } from 'react';

const FULL_DAY_NAMES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const PRODUCTION_COLOR = '#2F80ED';
const CGI_COLOR = '#F97316';
const DEFAULT_PRIMARY_COLOR = '#0F3F35';
const DEFAULT_ACCENT_COLOR = '#FFD22E';
const DEFAULT_REEL_COLOR = '#FF3366';

type PortraitMarker = 'reel' | 'post' | 'cgi' | 'production';

interface PortraitPrintLayoutProps {
    month: number;
    year: number;
    client: Client;
    calendarOccurrencesByDate: Record<string, CalendarOccurrence[]>;
    appLogoUrl?: string | null;
}

interface PortraitDayCounts {
    postCount: number;
    reelCount: number;
    productionCount: number;
    cgiCount: number;
    totalCount: number;
    marker: PortraitMarker | null;
}

interface PortraitClientPrintData {
    countsByDate: Record<string, PortraitDayCounts>;
    totalPosts: number;
    totalReels: number;
    totalProductions: number;
    totalCgi: number;
}

export default function PortraitPrintLayout({ month, year, client, calendarOccurrencesByDate, appLogoUrl }: PortraitPrintLayoutProps) {
    const monthName = DEFAULT_MONTH_NAMES[month - 1];
    const days = useMemo(() => buildCalendarDays(month, year), [month, year]);
    const weeks = useMemo(
        () => days
            .reduce<Array<Array<(typeof days)[number]>>>((allWeeks, day, index, source) => {
                if (index % 7 === 0) {
                    allWeeks.push(source.slice(index, index + 7));
                }

                return allWeeks;
            }, [])
            .filter(week => week.some(day => day.isCurrentMonth)),
        [days],
    );
    const data = useMemo(
        () => buildPortraitClientPrintData(calendarOccurrencesByDate, client.id),
        [calendarOccurrencesByDate, client.id],
    );
    const primaryColor = normalizeColor(client.print_primary_color, DEFAULT_PRIMARY_COLOR);
    const accentColor = normalizeColor(client.print_accent_color, DEFAULT_ACCENT_COLOR);
    const reelColor = normalizeColor(client.print_reel_color, DEFAULT_REEL_COLOR);
    const textColor = normalizeColor(client.print_text_color, '#FFFFFF');
    const clientNameFontSize = resolveClientNameFontSize(client.name);

    const logoUrl = client.main_logo_url || null;

    return (
        <section
            className="portrait-print-page"
            style={{
                '--portrait-primary-color': primaryColor,
                '--portrait-accent-color': accentColor,
                '--portrait-reel-color': reelColor,
                '--portrait-text-color': textColor,
                '--portrait-client-name-size': clientNameFontSize,
                fontFamily: '"ViolaEng", "Viola Eng", sans-serif',
            } as CSSProperties}
        >
            <div className="portrait-print-sheet">
                <header className="portrait-client-pill">
                    <svg className="portrait-client-pill-fill" viewBox="0 0 184 38" preserveAspectRatio="none" aria-hidden="true">
                        <rect width="184" height="38" rx="18" fill={primaryColor} />
                    </svg>
                    <div className="portrait-client-logo">
                        {logoUrl ? (
                            <img src={logoUrl} alt={client.name} />
                        ) : (
                            <span>{client.name.trim().charAt(0).toUpperCase() || 'C'}</span>
                        )}
                    </div>
                    <h1>{client.name}</h1>
                </header>

                <main className="portrait-calendar-stage">
                    <svg className="portrait-calendar-shape" viewBox="0 0 184 187" preserveAspectRatio="none" aria-hidden="true">
                        <path
                            d="M0 16 C0 7 7 0 16 0 H72 C79.7 0 86 6.3 86 14 V22 C86 29.7 92.3 36 100 36 H166 C176 36 184 44 184 54 V169 C184 179 176 187 166 187 H18 C8 187 0 179 0 169 Z"
                            fill={primaryColor}
                        />
                    </svg>

                    <div className="portrait-month-number">{String(month).padStart(2, '0')}</div>

                    <div className="portrait-month-pill">
                        <svg className="portrait-month-pill-fill" viewBox="0 0 88 26" preserveAspectRatio="none" aria-hidden="true">
                            <rect width="88" height="26" rx="13" fill={accentColor} />
                        </svg>
                        <span>{monthName}</span>
                    </div>

                    <div className="portrait-calendar-panel-content">
                        <div className="portrait-weekday-row">
                            {FULL_DAY_NAMES.map(dayName => (
                                <div key={dayName} className="portrait-weekday-cell">{dayName}</div>
                            ))}
                        </div>

                        <div
                            className="portrait-day-grid"
                            style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}
                        >
                            {weeks.flat().map(day => {
                                const dayCounts = data.countsByDate[day.key];
                                const marker = dayCounts?.marker || null;
                                const markerColor = marker ? resolveMarkerColor(marker, accentColor, reelColor) : null;

                                return (
                                    <div
                                        key={day.key}
                                        className={[
                                            'portrait-day-cell',
                                            day.isCurrentMonth ? '' : 'portrait-day-cell-empty',
                                            marker ? `portrait-day-cell-${marker}` : '',
                                        ].filter(Boolean).join(' ')}
                                    >
                                        {day.isCurrentMonth && (
                                            <span
                                                className={['portrait-day-number', marker ? 'portrait-day-number-marked' : ''].filter(Boolean).join(' ')}
                                                style={markerColor ? { '--portrait-marker-color': markerColor } as CSSProperties : undefined}
                                            >
                                                {marker && marker !== 'production' && (
                                                    <svg className="portrait-date-marker-fill" viewBox="0 0 100 100" aria-hidden="true">
                                                        <circle cx="50" cy="50" r="50" fill={markerColor ?? undefined} />
                                                    </svg>
                                                )}
                                                <span>{day.date}</span>
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </main>

                <br />

                <footer className="portrait-print-footer">
                    <div className="portrait-print-legend">
                        <LegendItem color={PRODUCTION_COLOR} label="Production Day" />
                        <LegendItem color={accentColor} label={`${data.totalPosts} Post`} />
                        <LegendItem color={reelColor} label={`${data.totalReels} Reel`} />
                        <LegendItem color={CGI_COLOR} label={`${data.totalCgi} CGI`} />
                    </div>
                    <div className="portrait-viola-brand">
                        <div className="portrait-viola-lockup">
                            <svg className="portrait-viola-logo" viewBox="0 0 520.04 418.21" aria-hidden="true">
                                <path fill={primaryColor} d="M520.04,43.31v208.34l-258.98,166.56L0,251.65V43.31c17.27,11.34,108.33,71.11,123.41,81.01v71.3l137.65,89.8,136.54-89.8v-71.3c22.04-14.57,99.12-65.58,122.45-81.01Z"/>
                                <polygon fill={primaryColor} points="397.6 .02 397.6 124.32 261.06 214.68 123.41 124.32 123.41 0 261.06 86.62 397.6 .02"/>
                            </svg>
                            <span className="portrait-viola-text" style={{ color: primaryColor }}>VIOLA</span>
                        </div>
                        <div className="portrait-viola-subtitle" style={{ color: primaryColor }}>Marketing and Technology Agency</div>
                    </div>
                </footer>
            </div>
        </section>
    );
}

function LegendItem({ color, label }: { color: string; label: string }) {
    return (
        <div className="portrait-legend-item">
            <svg className="portrait-legend-dot" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="50" fill={color} />
            </svg>
            <strong>{label}</strong>
        </div>
    );
}

function buildPortraitClientPrintData(calendarOccurrencesByDate: Record<string, CalendarOccurrence[]>, clientId: number): PortraitClientPrintData {
    const data: PortraitClientPrintData = {
        countsByDate: {},
        totalPosts: 0,
        totalReels: 0,
        totalProductions: 0,
        totalCgi: 0,
    };

    for (const [dateKey, occurrences] of Object.entries(calendarOccurrencesByDate)) {
        const clientOccurrences = occurrences.filter(occurrence => occurrence.client?.id === clientId);

        if (clientOccurrences.length === 0) {
            continue;
        }

        const counts: PortraitDayCounts = {
            postCount: 0,
            reelCount: 0,
            productionCount: 0,
            cgiCount: 0,
            totalCount: clientOccurrences.length,
            marker: null,
        };

        for (const occurrence of clientOccurrences) {
            if (occurrence.calendar_phase === 'production') {
                counts.productionCount += 1;
                data.totalProductions += 1;
                continue;
            }

            if (occurrence.calendar_phase === 'cgi') {
                counts.cgiCount += 1;
                data.totalCgi += 1;
                continue;
            }

            if (occurrence.calendar_phase === 'post') {
                if (resolvePostingKind(occurrence) === 'reel') {
                    counts.reelCount += 1;
                    data.totalReels += 1;
                } else {
                    counts.postCount += 1;
                    data.totalPosts += 1;
                }
            }
        }

        counts.marker = resolvePriorityMarker(counts);
        data.countsByDate[dateKey] = counts;
    }

    return data;
}

function resolvePriorityMarker(counts: PortraitDayCounts): PortraitMarker | null {
    if (counts.reelCount > 0) {
        return 'reel';
    }

    if (counts.postCount > 0) {
        return 'post';
    }

    if (counts.cgiCount > 0) {
        return 'cgi';
    }

    if (counts.productionCount > 0) {
        return 'production';
    }

    return null;
}

function resolveMarkerColor(marker: PortraitMarker, accentColor: string, reelColor: string): string {
    if (marker === 'reel') {
        return reelColor;
    }

    if (marker === 'post') {
        return accentColor;
    }

    if (marker === 'cgi') {
        return CGI_COLOR;
    }

    return PRODUCTION_COLOR;
}

function resolveClientNameFontSize(name: string): string {
    const length = name.trim().length;

    if (length <= 10) {
        return '52pt';
    }

    if (length <= 16) {
        return '38pt';
    }

    if (length <= 22) {
        return '31pt';
    }

    if (length <= 30) {
        return '25pt';
    }

    if (length <= 40) {
        return '20pt';
    }

    return '16pt';
}

function resolvePostingKind(occurrence: CalendarOccurrence): 'post' | 'reel' {
    const slug = occurrence.work_type?.slug?.trim().toLowerCase() || '';

    if (slug.includes('reel')) {
        return 'reel';
    }

    if (slug.includes('post')) {
        return 'post';
    }

    const typeName = occurrence.work_type?.name?.trim().toLowerCase() || '';

    return typeName.includes('reel') ? 'reel' : 'post';
}

function normalizeColor(value: string | null | undefined, fallback: string) {
    return value && /^#[0-9A-Fa-f]{6}$/.test(value) ? value : fallback;
}
