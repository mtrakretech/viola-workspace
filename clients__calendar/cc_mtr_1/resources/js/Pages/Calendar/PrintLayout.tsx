import { Client } from '@/types';
import { CalendarOccurrence, DEFAULT_MONTH_NAMES, buildCalendarDays } from './calendarConfig';
import { useMemo } from 'react';

const FULL_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface PrintLayoutProps {
    month: number;
    year: number;
    clients: Client[];
    calendarOccurrencesByDate: Record<string, CalendarOccurrence[]>;
    authClient: Client | null;
    selectedEmployee: { id: number; name: string } | null;
}

interface DayPostingCounts {
    postCount: number;
    reelCount: number;
    cgiCount: number;
    totalCount: number;
}

interface ClientPrintData {
    countsByDate: Record<string, DayPostingCounts>;
    occurrencesByDate: Record<string, CalendarOccurrence[]>;
    totalPosts: number;
    totalReels: number;
    totalCgi: number;
    totalItems: number;
    activeDays: number;
}

export default function PrintLayout({ month, year, clients, calendarOccurrencesByDate, authClient, selectedEmployee }: PrintLayoutProps) {
    const monthName = DEFAULT_MONTH_NAMES[month - 1];
    const weeks = useMemo(
        () => buildCalendarDays(month, year)
            .reduce<Array<Array<ReturnType<typeof buildCalendarDays>[number]>>>((allWeeks, day, index, source) => {
                if (index % 7 === 0) {
                    allWeeks.push(source.slice(index, index + 7));
                }

                return allWeeks;
            }, [])
            .filter(week => week.some(day => day.isCurrentMonth)),
        [month, year],
    );

    const clientPrintData = useMemo(
        () => (authClient ? buildClientPrintData(calendarOccurrencesByDate, authClient.id) : null),
        [authClient, calendarOccurrencesByDate],
    );

    const staffClientPages = useMemo(() => {
        if (authClient) {
            return [];
        }

        return clients
            .map(client => ({
                client,
                data: buildClientPrintData(calendarOccurrencesByDate, client.id),
            }))
            .filter(({ data }) => data.totalItems > 0);
    }, [authClient, calendarOccurrencesByDate, clients]);

    const staffHeaderTitle = selectedEmployee ? `${monthName} ${year} - ${selectedEmployee.name}` : `${monthName} ${year}`;

    const renderModernPrintPage = (pageKey: string, title: string, heading: string, data: ClientPrintData, pageClassName?: string) => (
        <section key={pageKey} className={['print-page', 'print-page-client', pageClassName].filter(Boolean).join(' ')}>
            <header className="print-header print-header-client">
                <h1 className="print-client-name">{title}</h1>
                <h2 className="print-month-year">{heading}</h2>
            </header>

            <div className="print-calendar-shell print-calendar-shell-client">
                <div className="print-weekday-row print-weekday-row-client">
                    {FULL_DAY_NAMES.map(dayName => (
                        <div key={dayName} className="print-weekday-cell print-weekday-cell-client">{dayName}</div>
                    ))}
                </div>

                <div
                    className="print-calendar-grid print-calendar-grid-client"
                    style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}
                >
                    {weeks.flat().map(day => {
                        const dayCounts = data.countsByDate[day.key];
                        const dayLabels = buildDayPrintLabels(dayCounts);

                        return (
                            <div
                                key={day.key}
                                className={[
                                    'print-day-cell',
                                    day.isCurrentMonth ? '' : 'print-day-cell-muted',
                                    dayLabels.length > 0 ? 'print-day-cell-active' : '',
                                ].filter(Boolean).join(' ')}
                            >
                                <div className="print-day-cell-head">
                                    <span className="print-day-number">{day.date}</span>
                                </div>

                                <div className="print-day-body print-day-body-client">
                                    {dayLabels.map(label => (
                                        <span key={`${day.key}-${label}`} className="print-day-event-label">
                                            {label}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="print-calendar-line-layer" aria-hidden="true">
                    {Array.from({ length: 8 }, (_, index) => (
                        <span
                            key={`vertical-${index}`}
                            className={[
                                'print-calendar-line',
                                'print-calendar-line-vertical',
                                index === 7 ? 'print-calendar-line-vertical-end' : '',
                            ].filter(Boolean).join(' ')}
                            style={index === 7 ? undefined : { left: `${(index / 7) * 100}%` }}
                        />
                    ))}
                    <span className="print-calendar-line print-calendar-line-horizontal print-calendar-line-top" />
                    <span className="print-calendar-line print-calendar-line-horizontal print-calendar-line-weekday-bottom" />
                    {weeks.slice(1).map((_, index) => (
                        <span
                            key={`horizontal-${index + 1}`}
                            className="print-calendar-line print-calendar-line-horizontal"
                            style={{ top: `calc(var(--print-weekday-height) + ((100% - var(--print-weekday-height)) * ${(index + 1) / weeks.length}))` }}
                        />
                    ))}
                    <span className="print-calendar-line print-calendar-line-horizontal print-calendar-line-bottom" />
                </div>
            </div>

            <footer className="print-footer print-footer-client">
                <div className="print-footer-totals">
                    <span>{data.totalPosts} Post</span>
                    <span>{data.totalReels} Reel</span>
                    <span>{data.totalCgi} CGI</span>
                </div>
                <div className="print-footer-handle">@violakrd</div>
                <div className="print-footer-brand">Viola Agency</div>
            </footer>
        </section>
    );

    if (authClient) {
        const data = clientPrintData ?? emptyClientPrintData();

        return (
            <div className="print-layout print-layout-client">
                {renderModernPrintPage(`client-${authClient.id}`, authClient.name, `${monthName} ${year}`, data)}
            </div>
        );
    }

    if (staffClientPages.length === 0) {
        return <div className="print-empty">No active clients to print for this month.</div>;
    }

    return (
        <div className="print-layout print-layout-staff-modern">
            {staffClientPages.map(({ client, data }) => (
                renderModernPrintPage(
                    `staff-${selectedEmployee?.id ?? 'all'}-${client.id}`,
                    client.name,
                    staffHeaderTitle,
                    data,
                    'print-page-employee',
                )
            ))}
        </div>
    );
}

function buildClientPrintData(calendarOccurrencesByDate: Record<string, CalendarOccurrence[]>, clientId: number): ClientPrintData {
    const data = emptyClientPrintData();

    for (const [dateKey, occurrences] of Object.entries(calendarOccurrencesByDate)) {
        const clientOccurrences = occurrences.filter(occurrence => {
            if (occurrence.client?.id !== clientId) {
                return false;
            }

            return occurrence.calendar_phase === 'post' || occurrence.calendar_phase === 'cgi';
        });

        if (clientOccurrences.length === 0) {
            continue;
        }

        const counts: DayPostingCounts = {
            postCount: 0,
            reelCount: 0,
            cgiCount: 0,
            totalCount: clientOccurrences.length,
        };

        for (const occurrence of clientOccurrences) {
            if (occurrence.calendar_phase === 'cgi') {
                counts.cgiCount += 1;
                data.totalCgi += 1;
                continue;
            }

            if (resolvePostingKind(occurrence) === 'reel') {
                counts.reelCount += 1;
                data.totalReels += 1;
            } else {
                counts.postCount += 1;
                data.totalPosts += 1;
            }
        }

        data.totalItems += counts.totalCount;
        data.activeDays += 1;
        data.countsByDate[dateKey] = counts;
        data.occurrencesByDate[dateKey] = clientOccurrences;
    }

    return data;
}

function emptyClientPrintData(): ClientPrintData {
    return {
        countsByDate: {},
        occurrencesByDate: {},
        totalPosts: 0,
        totalReels: 0,
        totalCgi: 0,
        totalItems: 0,
        activeDays: 0,
    };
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

function buildDayPrintLabels(dayCounts?: DayPostingCounts): string[] {
    if (!dayCounts) {
        return [];
    }

    const labels: string[] = [];

    if (dayCounts.postCount > 0) {
        labels.push('POST');
    }

    if (dayCounts.reelCount > 0) {
        labels.push('REEL');
    }

    if (dayCounts.cgiCount > 0) {
        labels.push('CGI');
    }

    return labels;
}
