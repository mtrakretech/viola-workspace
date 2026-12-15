import { Palette, Video } from "lucide-react";
import { deleteCalendarTask } from '@/lib/deleteCalendarTask';
import SatisfyingDeleteModal from '../../../../../../src/components/common/SatisfyingDeleteModal';
import CalendarPersonPicker from '@/Components/CalendarPersonPicker';
import CountUp from '@/Components/CountUp';
import Icon, { type IconName } from '@/Components/Icon';
import { closeOverlay } from './closeOverlay';
import '../../../css/calendar-overlays.css';
import { useScrollArrival } from './useScrollArrival';
import { usePanelArrival } from './usePanelArrival';
import ConfirmModal from '@/Components/ConfirmModal';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { TaskActionType } from '@/lib/taskMode';
import { orderWorkTypesForViewer } from '@/lib/taskOrder';
import { Client, PageProps, Task, WorkType } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { type CSSProperties, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Printer, X } from 'lucide-react';
import CalendarLogoTile from './CalendarLogoTile';
import {
    buildCalendarDays,
    CalendarOccurrence,
    CalendarSettings,
    DayTaskGroups,
    DEFAULT_DAY_NAMES,
    DEFAULT_MONTH_NAMES,
    EMPTY_DAY_GROUPS,
} from './calendarConfig';
import { DaySheet, MobileFilterSheet } from './DaySheet';
import ScheduleImportModal from './ScheduleImportModal';
import TaskFormModal from './TaskFormModal';
import PrintLayout from './PrintLayout';
import PortraitPrintLayout from './PortraitPrintLayout';
import { openCalendarPrint } from '@/lib/calendarPrint';

type PrintMode = 'legacy' | 'portrait';

interface CalendarProps extends PageProps {
    calendarReminders: import('@/Components/CalendarReminders').CalendarReminder[];
    calendarOccurrencesByDate: Record<string, CalendarOccurrence[]>;
    dayTasksByDate: Record<string, DayTaskGroups>;
    month: number;
    year: number;
    selectedUserId: number | null;
    selectedClientId: number | null;
    selectedEmployee: { id: number; name: string } | null;
    previewClient: Client | null;
    calendarClientSummary: { posts: number; reels: number; stories: number; xams: number; posted: number; editing: number; posts_done: number } | null;
    employees: { id: number; name: string; avatar_url?: string }[];
    scheduleImportEmployees: { id: number; name: string }[];
    recentScheduleImports: {
        id: string;
        source_filename: string;
        target_month: string;
        created_count: number;
        skipped_count: number;
        removed_count: number | null;
        removed_at: string | null;
        created_at: string;
    }[];
    clientPreviewClients: Pick<Client, 'id' | 'name' | 'main_logo_url'>[];
    clients: Client[];
    workTypes: WorkType[];
    users: { id: number; name: string }[];
    canCreateTasks: boolean;
    canFilterOverview: boolean;
    settings: CalendarSettings;
}

export default function CalendarIndex() {
    useScrollArrival();
    usePanelArrival();
    useEffect(() => {
        document.body.classList.add('calendar-overlay-motion');
        return () => document.body.classList.remove('calendar-overlay-motion');
    }, []);
    const props = usePage<CalendarProps>().props;
    const {
        auth,
        calendarOccurrencesByDate,
        dayTasksByDate,
        month,
        year,
        employees,
        clientPreviewClients,
        clients,
        previewClient,
        selectedEmployee,
        workTypes,
        users,
    } = props;
    const { settings } = props;
    const isClientPreview = Boolean(previewClient);
    const canManageTaskPhases = !auth.isClient && !isClientPreview;
    const canShowPrivateTaskDetails = !auth.isClient && !isClientPreview;
    const canCreateTasks = props.canCreateTasks && (!isClientPreview || auth.isSuperAdmin);
    const canImport = auth.isSuperAdmin;
    const canShowEmployeeFilter = props.canFilterOverview && employees.length > 0 && !isClientPreview;
    const canShowMobileFiltersButton = props.canFilterOverview && (employees.length > 0 || clientPreviewClients.length > 0);
    const shouldUseRightAlignedPrintButton = !auth.isSuperAdmin;
    const hasDesktopToolbarActions = canShowEmployeeFilter || canCreateTasks || !shouldUseRightAlignedPrintButton;
    const singlePrintClient = auth.client || previewClient || null;
    const [previewType, setPreviewType] = useState('all');
    const summaryTypes: Record<string, string[]> = { Designs: ['post', 'over-post', 'design'], Reels: ['reel', 'over-reel'], 'Extra Design': ['over-post'], 'Extra Reel': ['over-reel'] };
    const matchesPreview = (item: CalendarOccurrence) => previewType === 'all' || (summaryTypes[previewType] || []).includes(item.work_type?.slug || '');
    const togglePreview = (label: string) => setPreviewType(current => current === label ? 'all' : label);
    const calendarTotals = useMemo(() => {
        const prefix = `${year}-${String(month).padStart(2, '0')}-`;
        const posts = Object.entries(calendarOccurrencesByDate).filter(([date]) => date.startsWith(prefix))
            .flatMap(([, occurrences]) => occurrences).filter(occurrence => occurrence.calendar_phase === 'post');
        const unique = [...new Map(posts.map(post => [post.task_id, post])).values()];
        const countType = (type: string) => unique.filter(item => item.work_type?.slug === type || item.work_type?.slug === `over-${type}`).length;
        return { clients: new Set(unique.map(post => post.client?.id).filter(Boolean)).size, scheduled: unique.length, completed: unique.filter(post => post.phase_status === 'completed').length, pending: unique.filter(post => post.phase_status === 'pending').length, extraPosts: unique.filter(item => item.work_type?.slug === 'over-post').length, extraReels: unique.filter(item => item.work_type?.slug === 'over-reel').length, posts: countType('post'), reels: countType('reel'), stories: countType('story'), other: unique.filter(item => !['post', 'over-post', 'reel', 'over-reel', 'story', 'over-story'].includes(item.work_type?.slug || '')).length };
    }, [calendarOccurrencesByDate, month, year]);

    const addTaskWorkTypes = useMemo(
        () => orderWorkTypesForViewer(workTypes, Object.values(dayTasksByDate).flatMap(groups => Object.values(groups).flat()), auth.user),
        [workTypes, dayTasksByDate, auth.user],
    );

    const [selectedDate, setSelectedDate] = useState<string | null>(() => {
        const date = new URLSearchParams(window.location.search).get('date');
        return date && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) ? date : null;
    });
    const [filterUserId, setFilterUserId] = useState<string>(props.selectedUserId?.toString() || '');
    const [filterClientId, setFilterClientId] = useState<string>(props.selectedClientId?.toString() || '');
    const [sidebarTab, setSidebarTab] = useState<'clients' | 'employees'>(props.selectedUserId ? 'employees' : 'clients');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [taskDate, setTaskDate] = useState<string>();
    const [showMobileFilters, setShowMobileFilters] = useState(false);
    const [showScheduleImport, setShowScheduleImport] = useState(false);
    const [printMode, setPrintMode] = useState<PrintMode>('legacy');
    const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
    const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
    const [confirmRevert, setConfirmRevert] = useState<{ task: Task; phase: TaskActionType } | null>(null);
    const [pendingAction, setPendingAction] = useState<{ task: Task; phase: TaskActionType } | null>(null);
    const [notifyRoles, setNotifyRoles] = useState(false);
    const [actionNotes, setActionNotes] = useState('');

    const taskDialog = useRef<HTMLDivElement>(null);
    const [submittingAction, setSubmittingAction] = useState(false);

    useEffect(() => {
        const dialog = taskDialog.current;
        if (!pendingAction || !dialog) return;
        const trigger = document.activeElement;
        dialog.querySelector('button')?.focus({ preventScroll: true });
        return () => {
            if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
        };
    }, [pendingAction]);

    const calendarThemeStyle = useMemo(() => ({
        '--calendar-header-bg-color': settings.calendar_header_bg_color,
        '--calendar-header-border-color': settings.calendar_header_border_color,
        '--calendar-month-number-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-month-name-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-year-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-filter-bg-color': settings.calendar_filter_bg_color,
        '--calendar-filter-text-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-filter-border-color': settings.calendar_filter_border_color,
        '--calendar-action-button-bg-color': settings.calendar_action_button_bg_color,
        '--calendar-action-button-text-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-action-button-border-color': settings.calendar_action_button_border_color,
        '--calendar-legend-chip-bg-color': settings.calendar_legend_chip_bg_color,
        '--calendar-legend-chip-text-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-legend-chip-border-color': settings.calendar_legend_chip_border_color,
        '--calendar-grid-bg-color': settings.calendar_grid_bg_color,
        '--calendar-grid-border-color': settings.calendar_grid_border_color,
        '--calendar-weekday-bg-color': 'color-mix(in srgb, ' + settings.calendar_weekday_bg_color + ' ' + (settings.calendar_weekday_opacity || '100') + '%, transparent)',
        '--calendar-weekday-text-color': settings.calendar_weekday_text_color,
        '--calendar-day-bg-color': settings.calendar_day_bg_color,
        '--calendar-day-hover-bg-color': settings.calendar_day_hover_bg_color,
        '--calendar-today-bg-color': settings.calendar_today_bg_color,
        '--calendar-today-badge-bg-color': settings.calendar_today_badge_bg_color,
        '--calendar-today-badge-text-color': settings.calendar_today_badge_text_color,
        '--calendar-date-badge-bg-color': settings.calendar_date_badge_bg_color,
        '--calendar-date-badge-text-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-date-badge-muted-bg-color': settings.calendar_date_badge_muted_bg_color,
        '--calendar-date-badge-muted-text-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-logo-tile-bg-color': settings.calendar_logo_tile_bg_color,
        '--calendar-marker-fallback-text-color': 'var(--workspace-primary, #f4e8be)',
        '--calendar-day-sheet-bg-color': settings.calendar_day_sheet_bg_color,
        '--calendar-day-sheet-border-color': settings.calendar_day_sheet_border_color,
        '--calendar-day-sheet-section-bg-color': settings.calendar_day_sheet_section_bg_color,
        '--calendar-day-prepare-color': settings.day_color_prepare,
        '--calendar-day-post-color': settings.day_color_post,
        '--calendar-day-production-color': settings.day_color_production,
        '--calendar-day-cgi-color': settings.day_color_cgi,
    }) as CSSProperties, [settings]);

    const calendarDays = useMemo(() => buildCalendarDays(month, year), [month, year]);
    const todayStr = useMemo(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }, []);

    useEffect(() => {
        const handleAfterPrint = () => {
            setPrintMode('legacy');
        };

        window.addEventListener('afterprint', handleAfterPrint);

        return () => window.removeEventListener('afterprint', handleAfterPrint);
    }, []);

    const selectedDayGroups = selectedDate ? (dayTasksByDate[selectedDate] || EMPTY_DAY_GROUPS) : EMPTY_DAY_GROUPS;
    const phaseSections = [
        { phase: 'post' as const, label: settings.calendar_post_day_text, tasks: selectedDayGroups.post },
    ];

    const visitCalendar = (nextMonth: number, nextYear: number, nextUserId = filterUserId, nextClientId = filterClientId) => {
        const resolvedClientId = nextClientId || '';
        const resolvedUserId = resolvedClientId ? '' : nextUserId;

        router.get('/clients-calendar/calendar', {
            month: nextMonth,
            year: nextYear,
            user_id: resolvedUserId || undefined,
            client_id: resolvedClientId || undefined,
        }, { preserveState: true, only: ['month', 'year', 'selectedUserId', 'selectedClientId', 'selectedEmployee', 'previewClient', 'calendarClientSummary', 'dayTasksByDate', 'calendarOccurrencesByDate', 'recentScheduleImports'] });
    };

    const navigate = (direction: -1 | 1) => {
        let nextMonth = month + direction;
        let nextYear = year;
        if (nextMonth < 1) {
            nextMonth = 12;
            nextYear -= 1;
        }
        if (nextMonth > 12) {
            nextMonth = 1;
            nextYear += 1;
        }

        visitCalendar(nextMonth, nextYear);
    };

    const handleUserFilter = (userId: string) => {
        const nextClientId = userId ? '' : filterClientId;

        setSelectedDate(null);
        setFilterUserId(userId);
        if (userId) {
            setFilterClientId('');
        }
        setShowMobileFilters(false);
        visitCalendar(month, year, userId, nextClientId);
    };

    const handleClientFilter = (clientId: string) => {
        setSelectedDate(null);
        setFilterClientId(clientId);
        if (clientId) {
            setFilterUserId('');
        }
        setShowMobileFilters(false);
        visitCalendar(month, year, clientId ? '' : filterUserId, clientId);
    };

    const [createReturnDate, setCreateReturnDate] = useState<string | null>(null);
    const openCreateForDate = (dateKey?: string) => {
        setCreateReturnDate(selectedDate);
        setTaskDate(dateKey);
        setSelectedDate(null);
        setTaskToEdit(null);
        setShowCreateModal(true);
    };

    const runPrint = (mode: PrintMode) => {
        flushSync(() => setPrintMode(mode));
        const scopeName = singlePrintClient?.name || selectedEmployee?.name || 'All Clients';
        const title = scopeName + ' & Viola Agency - ' + DEFAULT_MONTH_NAMES[month - 1] + ' ' + year;
        if (!openCalendarPrint(document.querySelector<HTMLElement>('.print-container-active'), title)) {
            window.alert('Print preview could not open. Please open this page in Safari or Chrome and try again.');
        }
    };

    const handlePrint = () => {
        void runPrint('legacy');
    };

    const submitPhaseAction = (event: FormEvent) => {
        event.preventDefault();

        if (!pendingAction || submittingAction) {
            return;
        }

        const { task, phase } = pendingAction;
        const payload = { notes: actionNotes, notify_roles: phase === 'post' && notifyRoles };
        const options = { preserveScroll: true, onStart: () => setSubmittingAction(true), onFinish: () => setSubmittingAction(false), onSuccess: () => closeOverlay('.modal-backdrop:has(.task-completion-modal)', () => setPendingAction(null)) };

        if (phase === 'prepare') {
            router.post(`/clients-calendar/tasks/${task.id}/prepare`, payload, options);
            return;
        }

        if (phase === 'production') {
            router.post(`/clients-calendar/tasks/${task.id}/produce`, payload, options);
            return;
        }

        if (phase === 'cgi') {
            router.post(`/clients-calendar/tasks/${task.id}/cgi`, payload, options);
            return;
        }

        router.put(`/clients-calendar/tasks/${task.id}/complete`, payload, options);
    };

    return (
        <AuthenticatedLayout title={settings.calendar_page_title}>
            <Head title={settings.calendar_page_title} />

            <div className="calendar-redesign-page" style={calendarThemeStyle}>
                <div className="calendar-three-column">
                {(props.canFilterOverview || auth.isClient) && <aside className="calendar-client-panel no-print" aria-label="Client preview">
                    <div className="calendar-sidebar-tabs" role="group" aria-label="Calendar filter type"><button type="button" aria-pressed={sidebarTab === 'clients'} onClick={() => setSidebarTab('clients')}>Clients</button>{!auth.isClient && <button type="button" aria-pressed={sidebarTab === 'employees'} onClick={() => setSidebarTab('employees')}>Employees</button>}</div>
                    <div className={sidebarTab === 'clients' ? 'calendar-sidebar-list active' : 'calendar-sidebar-list'}><h2>Clients</h2>
                    {!auth.isClient && <button type="button" className={!filterClientId ? 'selected' : ''} aria-pressed={!filterClientId} onClick={() => handleClientFilter('')}>All clients</button>}
                    {clientPreviewClients.map(client => <button type="button" key={client.id} className={String(client.id) === filterClientId ? 'selected' : ''} aria-pressed={String(client.id) === filterClientId} onClick={() => handleClientFilter(String(client.id))}>{client.main_logo_url ? <img className="calendar-client-logo" src={client.main_logo_url} alt="" loading="lazy" /> : <span className="calendar-client-avatar">{client.name.charAt(0)}</span>}<span>{client.name}</span></button>)}
                    </div><div className={sidebarTab === 'employees' ? 'calendar-sidebar-list active' : 'calendar-sidebar-list'}><h2>Employees</h2>
                    <button type="button" className={!filterUserId && !filterClientId ? 'selected' : ''} aria-pressed={!filterUserId && !filterClientId} onClick={() => { setFilterClientId(''); setFilterUserId(''); setSelectedDate(null); visitCalendar(month, year, '', ''); }}>All employees</button>
                    {employees.map(employee => <button type="button" key={employee.id} className={String(employee.id) === filterUserId ? 'selected' : ''} aria-pressed={String(employee.id) === filterUserId} onClick={() => handleUserFilter(String(employee.id))}>{employee.avatar_url ? <img src={employee.avatar_url} alt="" loading="lazy" /> : <span className="calendar-client-avatar calendar-unknown-avatar" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0z"/></svg></span>}<span>{employee.name}</span></button>)}
                    </div>
                </aside>}
                <div className="calendar-shell">
                    <div className={['calendar-redesign-header', shouldUseRightAlignedPrintButton ? 'calendar-redesign-header-print-right' : ''].filter(Boolean).join(' ')}>
                        <div className="calendar-compact-toolbar">
                            <div className="calendar-compact-top">
                            <div className="calendar-month-nav">
                                <button type="button" className="calendar-nav-button" onClick={() => navigate(-1)} aria-label="Previous month" data-ui-copy="copy-7b61d083eb13" data-ui-aria-label="copy-834ed9e90684">←</button>
                                <div className="calendar-month-heading">
                                    <span className="calendar-month-heading-name">{DEFAULT_MONTH_NAMES[month - 1]}</span>
                                    <span className="calendar-month-heading-year">{year}</span>
                                </div>
                                <button type="button" className="calendar-nav-button" onClick={() => navigate(1)} aria-label="Next month" data-ui-copy="copy-5e5112bd1a28" data-ui-aria-label="copy-c321b54abf75">→</button>
                            </div>

                            <div className="calendar-compact-buttons">
                                <button type="button" className="btn btn-secondary no-print" onClick={handlePrint} data-ui-copy="copy-d61c0fe2eeed">Print</button>
                                {canImport && <button type="button" className="btn btn-secondary no-print" onClick={() => setShowScheduleImport(true)} data-ui-copy="copy-226161b569e6">Import PDF</button>}
                                {canCreateTasks && <button type="button" className="btn calendar-add-button" onClick={() => openCreateForDate(selectedDate || todayStr)}>+ {settings.calendar_add_task_text}</button>}
                            </div>
                            </div>
                            <div className="calendar-compact-filters">
                            {auth.isSuperAdmin && clientPreviewClients.length > 0 && (
                                <label><span data-ui-copy="copy-83e6b6ad4785">Client preview</span>
                                    <CalendarPersonPicker label="Client preview" value={String(filterClientId || '')} onChange={handleClientFilter} options={[{id:'',name:'Client Preview'}, ...clientPreviewClients.map(client => ({id:String(client.id),name:client.name,image:client.main_logo_url}))]} />
                                </label>
                            )}
                            </div>
                            {props.canFilterOverview && <div className="calendar-mobile-pickers">
                                <CalendarPersonPicker label="Clients" value={String(filterClientId || '')} onChange={handleClientFilter} options={[{ id:'', name:'Clients' }, ...clientPreviewClients.map(client => ({ id:String(client.id), name:client.name, image:client.main_logo_url }))]} />
                                <CalendarPersonPicker label="Employee" value={String(filterUserId || '')} onChange={handleUserFilter} options={[{ id:'', name:'Employees' }, ...employees.map(employee => ({ id:String(employee.id), name:employee.name, image:employee.avatar_url }))]} />
                            </div>}
                        </div>

                    </div>

                    <div className="calendar-desktop-shell" key={`${year}-${month}-${props.selectedUserId}-${props.selectedClientId}`}>
                        <div className="calendar-weekday-row">
                            {DEFAULT_DAY_NAMES.map((name, index) => (
                                <div key={name} className={`calendar-weekday-cell${index === 5 ? ' calendar-friday-heading' : ''}`}>{name}</div>
                            ))}
                        </div>

                        <div className="calendar-desktop-grid">
                            {calendarDays.map((day, index) => {
                                if (!day.isCurrentMonth) return null;
                                const occurrences = (calendarOccurrencesByDate[day.key] || []).filter(matchesPreview);
                                const canOpen = (auth.isSuperAdmin && !isClientPreview) || occurrences.length > 0;
                                const isToday = day.key === todayStr;
                                const columns = Math.ceil(Math.sqrt(occurrences.length || 1));
                                const rows = Math.ceil(occurrences.length / columns) || 1;
                                const badgeClassName = [
                                    'calendar-date-badge',
                                    isToday ? 'calendar-date-badge-today' : '',
                                ].filter(Boolean).join(' ');

                                return (
                                    <button
                                        key={day.key}
                                        type="button"
                                        className={['calendar-day-card', isToday ? 'calendar-day-card-today' : '', index % 7 === 5 ? 'calendar-day-card-friday' : ''].filter(Boolean).join(' ')}
                                        style={day.date === 1 ? { gridColumnStart: index % 7 + 1 } : undefined}
                                        onClick={() => canOpen && setSelectedDate(day.key)}
                                        disabled={!canOpen}
                                    >
                                        <div className="calendar-day-card-inner">
                                            <span className={badgeClassName}>{day.date}</span>
                                            <div className="calendar-day-logo-grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
                                                {occurrences.map(occurrence => (
                                                    <CalendarLogoTile key={occurrence.occurrence_key} occurrence={occurrence} />
                                                ))}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
                {<aside className="calendar-client-details no-print" aria-label="Client details">
                    {previewClient ? <><div className="calendar-client-profile">{previewClient.main_logo_url && <img src={previewClient.main_logo_url} alt="" />}<h2>{previewClient.name}</h2><p>{DEFAULT_MONTH_NAMES[month - 1]} {year}</p></div>
                    {props.calendarClientSummary && <dl className="calendar-summary-list">{([ ['Designs', props.calendarClientSummary.posts, 'image'], ['Reels', props.calendarClientSummary.reels, 'video'], ['Stories', props.calendarClientSummary.stories, 'layers'], ['Posts done', props.calendarClientSummary.posts_done, 'check'], ['XAM', props.calendarClientSummary.xams, 'video'], ['Reels editing', props.calendarClientSummary.editing, 'film'], ['Reels posted', props.calendarClientSummary.posted, 'check'] ] as [string, number, IconName][]).filter(([label]) => !auth.isClient || !['Clients scheduled','Stories','Other types'].includes(label)).map(([label, value, icon]) => <div key={label} role={summaryTypes[label] ? 'button' : undefined} tabIndex={summaryTypes[label] ? 0 : undefined} aria-pressed={summaryTypes[label] ? previewType === label : undefined} onClick={() => summaryTypes[label] && togglePreview(label)} onKeyDown={event => { if (summaryTypes[label] && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); togglePreview(label); } }} style={label === "Designs" ? { color: "#facc15", background: "#facc1514", borderColor: "#facc1540" } : label === "Reels" ? { color: "#fb4b55", background: "#fb4b5514", borderColor: "#fb4b5540" } : undefined} className={label === 'Completed' || label === 'Posts done' ? 'calendar-summary-completed' : label === 'Pending' || label === 'XAM' ? 'calendar-summary-pending' : undefined}><dt><span className="calendar-summary-icon" style={{ color: label === "Designs" ? "#facc15" : label === "Reels" ? "#fb4b55" : undefined }}>{["Designs", "Extra Design"].includes(label) ? <Palette size={15} /> : ["Reels", "Extra Reel"].includes(label) ? <Video size={15} /> : <Icon name={icon} size={15} />}</span>{label}</dt><dd>{value ?? 0}</dd></div>)}</dl>}</> : <>{selectedEmployee ? <div className="calendar-client-profile calendar-employee-profile">{employees.find(employee => employee.id === selectedEmployee.id)?.avatar_url ? <img src={employees.find(employee => employee.id === selectedEmployee.id)?.avatar_url} alt="" /> : <span className="calendar-employee-avatar">{selectedEmployee.name.charAt(0)}</span>}<h2>{selectedEmployee.name}</h2><p>{DEFAULT_MONTH_NAMES[month - 1]} {year}</p></div> : <h2>{auth.isClient ? "Your calendar" : "All clients"}</h2>}<dl className="calendar-summary-list">{([ ['Clients scheduled', calendarTotals.clients, 'user'], ['Total scheduled', calendarTotals.scheduled, 'calendar'], ['Designs', calendarTotals.posts, 'image'], ['Reels', calendarTotals.reels, 'video'], ['Stories', calendarTotals.stories, 'layers'], ['Extra Design', calendarTotals.extraPosts, 'image'], ['Extra Reel', calendarTotals.extraReels, 'video'], ['Completed', calendarTotals.completed, 'check'], ['Pending', calendarTotals.pending, 'clock'] ] as [string, number, IconName][]).filter(([label]) => !auth.isClient || !['Clients scheduled','Stories','Other types'].includes(label)).map(([label, value, icon]) => <div key={label} role={summaryTypes[label] ? 'button' : undefined} tabIndex={summaryTypes[label] ? 0 : undefined} aria-pressed={summaryTypes[label] ? previewType === label : undefined} onClick={() => summaryTypes[label] && togglePreview(label)} onKeyDown={event => { if (summaryTypes[label] && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); togglePreview(label); } }} style={label === "Designs" ? { color: "#facc15", background: "#facc1514", borderColor: "#facc1540" } : label === "Reels" ? { color: "#fb4b55", background: "#fb4b5514", borderColor: "#fb4b5540" } : undefined} className={label === 'Completed' || label === 'Posts done' ? 'calendar-summary-completed' : label === 'Pending' || label === 'XAM' ? 'calendar-summary-pending' : undefined}><dt><span className="calendar-summary-icon" style={{ color: label === "Designs" ? "#facc15" : label === "Reels" ? "#fb4b55" : undefined }}>{["Designs", "Extra Design"].includes(label) ? <Palette size={15} /> : ["Reels", "Extra Reel"].includes(label) ? <Video size={15} /> : <Icon name={icon} size={15} />}</span><span className="calendar-summary-label">{label}</span></dt><dd>{label === 'Clients scheduled' ? <CountUp value={value} /> : value}</dd></div>)}</dl></>}
                </aside>}
                </div>

                {selectedDate && (
                    <DaySheet
                        dateKey={selectedDate}
                        settings={settings}
                        sections={phaseSections}
                        reminders={(props.calendarReminders || []).filter(reminder => reminder.remind_at.slice(0, 10) === selectedDate)}
                        clients={clients}
                        employees={employees}
                        isSuperAdmin={auth.isSuperAdmin && !isClientPreview}
                        canCreateTasks={canCreateTasks}
                        canManageTaskPhases={canManageTaskPhases}
                        postOnly={Boolean(auth.postOnly)}
                        showPrivateTaskDetails={canShowPrivateTaskDetails}
                        onClose={() => closeOverlay('.calendar-day-sheet-backdrop', () => setSelectedDate(null))}
                        onCreateTask={() => openCreateForDate(selectedDate)}
                        onAction={(task, phase) => {
                            if (!canManageTaskPhases || (auth.postOnly && phase !== 'post')) {
                                return;
                            }
                            setPendingAction({ task, phase });
                            setNotifyRoles(false);
                            setActionNotes(task.notes || '');
                        }}
                        onEdit={task => {
                            setSelectedDate(null);
                            setTaskToEdit(task);
                            setShowCreateModal(true);
                        }}
                        onDelete={setTaskToDelete}
                        onRevert={setConfirmRevert}
                    />
                )}

                {showMobileFilters && (
                    <MobileFilterSheet
                        employees={employees}
                        clientPreviewClients={clientPreviewClients}
                        filterUserId={filterUserId}
                        filterClientId={filterClientId}
                        employeeLabel={settings.calendar_all_employees_text}
                        clientLabel="Client Preview"
                        onApply={(userId, clientId) => {
                            if (clientId) {
                                handleClientFilter(clientId);
                                return;
                            }

                            handleUserFilter(userId);
                        }}
                        onClose={() => closeOverlay('.calendar-day-sheet-backdrop', () => setShowMobileFilters(false))}
                    />
                )}
            </div>

            {showCreateModal && (canCreateTasks || taskToEdit?.can_edit) && (
                <TaskFormModal
                    key={taskToEdit?.id || 'new'}
                    clients={clients}
                    workTypes={taskToEdit ? workTypes : addTaskWorkTypes}
                    users={users}
                    task={taskToEdit}
                    onDelete={task => {
                        setShowCreateModal(false);
                        setTaskToEdit(null);
                        setTaskToDelete(task);
                    }}
                    defaultDate={taskDate || todayStr}
                    settings={settings}
                    onClose={() => {
                        closeOverlay('.modal-backdrop:has(.batch-task-modal, .calendar-edit-task-modal)', () => {
                            setShowCreateModal(false);
                            if (createReturnDate) setSelectedDate(createReturnDate);
                            setCreateReturnDate(null);
                            setTaskToEdit(null);
                        });
                    }}
                />
            )}

            {canManageTaskPhases && pendingAction && (
                <div className="modal-backdrop task-completion-backdrop" onClick={() => closeOverlay('.modal-backdrop:has(.task-completion-modal)', () => setPendingAction(null))}>
                    <div ref={taskDialog} className="modal task-completion-modal glass-surface" onKeyDown={event => {
                        if (event.key !== 'Tab') return;
                        const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), textarea, input');
                        const first = controls[0];
                        const last = controls[controls.length - 1];
                        if (event.shiftKey ? event.target === first : event.target === last) {
                            event.preventDefault();
                            (event.shiftKey ? last : first)?.focus();
                        }
                    }} role="dialog" aria-modal="true" aria-labelledby="task-completion-title" onClick={event => event.stopPropagation()}>
                        <div className="task-completion-heading"><div className="task-completion-icon" data-ui-copy="copy-a47f38d4d0ff">✓</div><div><h3 className="modal-title" id="task-completion-title"><span data-ui-copy="copy-d03a8b78bd75">Mark </span>{pendingAction.phase === 'prepare' ? <span data-ui-copy="copy-10f2f4f615f7">{"Prepare"}</span> : pendingAction.phase === 'production' ? <span data-ui-copy="copy-0a3a97e5adca">{"Production"}</span> : pendingAction.phase === 'cgi' ? <span data-ui-copy="copy-9b857b0363af">{"CGI"}</span> : <span data-ui-copy="copy-95a7907bf9e7">{"Post"}</span>}<span data-ui-copy="copy-4a99df1b2332"> Done</span></h3><span>{pendingAction.task.client?.name || <span data-ui-copy="copy-80463c91042e">{"Task"}</span>}</span></div><button type="button" aria-label="Close" onClick={() => closeOverlay('.modal-backdrop:has(.task-completion-modal)', () => setPendingAction(null))} data-ui-copy="copy-754eb8522eed" data-ui-aria-label="copy-efb8913ed898">×</button></div>

                        <form onSubmit={submitPhaseAction}>
                            {!auth.postOnly && <div className="form-group">
                                <label className="form-label" htmlFor="completion-notes"><span data-ui-copy="copy-2947662ac167">Notes </span><span data-ui-copy="copy-81d5f06db326">optional</span></label>
                                <textarea id="completion-notes" className="form-textarea" value={actionNotes} onChange={event => setActionNotes(event.target.value)} rows={4} maxLength={2000} placeholder="Add a note…" data-ui-placeholder="copy-484bd4bd7430" />
                            </div>}

                            {pendingAction.phase === 'post' && <label className="task-completion-notify"><input type="checkbox" checked={notifyRoles} onChange={event => setNotifyRoles(event.target.checked)} /><span className="task-notify-bell"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg></span><span><strong>Notify content writers</strong><small>Content writers only</small></span></label>}

                            <div className="modal-actions">
                                <button type="submit" disabled={submittingAction} className="glass-button glass-surface" data-ui-copy="copy-63afaa6afb16">
                                    <span className="glass-button-text">Confirm</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showScheduleImport && canImport && (
                <ScheduleImportModal
                    clients={clients}
                    employees={props.scheduleImportEmployees}
                    recentImports={props.recentScheduleImports}
                    workTypes={workTypes}
                    defaultTargetMonth={getCurrentMonthValue()}
                    onClose={() => closeOverlay('.schedule-import-backdrop', () => setShowScheduleImport(false))}
                />
            )}

            <ConfirmModal
                isOpen={confirmRevert !== null}
                title="Revert Phase"
                message={confirmRevert ? `Revert the ${confirmRevert.phase} phase for ${confirmRevert.task.client?.name || 'this client'}?` : ''}
                confirmText="Revert"
                type="warning"
                onConfirm={() => {
                    if (!confirmRevert) {
                        return;
                    }
                    router.put(`/clients-calendar/tasks/${confirmRevert.task.id}/revert`, { phase: confirmRevert.phase }, { preserveScroll: true, onSuccess: () => setConfirmRevert(null) });
                }}
                onCancel={() => closeOverlay('.modal-backdrop:has(.workspace-confirm-modal)', () => setConfirmRevert(null))} data-ui-title="copy-7176a00eb9bb"
            />

            <SatisfyingDeleteModal
                isOpen={taskToDelete !== null}
                title="Delete task?"
                itemName={taskToDelete?.client?.name}
                description="This task will be permanently deleted."
                onClose={() => setTaskToDelete(null)}
                onConfirmDelete={() => taskToDelete ? deleteCalendarTask(taskToDelete.id) : Promise.reject()}
            />

            {printMode === 'portrait' && (
                <style media="print">
                    {'@page { size: A4 portrait; margin: 0; }'}
                </style>
            )}

            <div className={['print-container', printMode === 'legacy' ? 'print-container-active' : ''].filter(Boolean).join(' ')}>
                <PrintLayout
                    month={month}
                    year={year}
                    clients={clients}
                    calendarOccurrencesByDate={calendarOccurrencesByDate}
                    authClient={singlePrintClient}
                    selectedEmployee={selectedEmployee}
                />
            </div>
            {singlePrintClient && (
                <div className={['portrait-print-container', printMode === 'portrait' ? 'print-container-active' : ''].filter(Boolean).join(' ')}>
                    <PortraitPrintLayout
                        month={month}
                        year={year}
                        client={singlePrintClient}
                        calendarOccurrencesByDate={calendarOccurrencesByDate}
                        appLogoUrl={props.appSettings?.logo}
                    />
                </div>
            )}
        </AuthenticatedLayout>
    );
}

function getCurrentMonthValue(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
