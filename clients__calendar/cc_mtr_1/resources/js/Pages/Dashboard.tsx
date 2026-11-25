import ClientPrimaryLogo from '@/Components/ClientPrimaryLogo';
import CountUp from '@/Components/CountUp';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import {
    getTaskMode,
    getTaskModeColor,
    getTaskModeLabel,
    getTaskPhaseStatus,
    isTaskEffectivelyCompleted,
    getTaskActionPastTense,
    TaskActionType,
} from '@/lib/taskMode';
import { PageProps, Task } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import { AlarmClock } from 'lucide-react';
import DashboardWeather from '@/Components/DashboardWeather';
import { CalendarReminders, type CalendarReminder } from '@/Components/CalendarReminders';

interface DashboardProps extends PageProps {
    calendarReminders: CalendarReminder[];
    reminderDates: { yesterday: string; today: string; tomorrow: string };
    taskReminderTimes?: Record<string, string>;
    reminderTaskIds: number[];
    todayTasks: Task[];
    yesterdayTasks: Task[];
    tomorrowTasks: Task[];
    stats: {
        total_today: number;
        completed_today: number;
        pending_today: number;
        total_yesterday: number;
        total_tomorrow: number;
        total_month: number;
        active_clients: number;
    };
}

export default function Dashboard() {
    const { todayTasks, yesterdayTasks, tomorrowTasks, stats, auth, appSettings, reminderTaskIds, calendarReminders = [], reminderDates } = usePage<DashboardProps>().props;
    const [welcome, setWelcome] = useState({ dashboard_title: '{greeting}, {name}!', dashboard_subtitle: "Here's your work overview.", dashboard_title_color: '#f4e8be', dashboard_subtitle_color: '#a6a6a6', dashboard_use_primary: '1', primary_color: '#f4e8be', ...Object.fromEntries(Object.entries(appSettings || {}).filter(([key]) => key.startsWith('workspace_')).map(([key,value]) => [key.slice(10),value])) });
    useEffect(() => {
        let active = true;
        const update = (event: Event) => setWelcome(current => ({...current, ...(event as CustomEvent).detail}));
        fetch('/clients-calendar/workspace/branding', {headers:{Accept:'application/json'}}).then(response => { if (!response.ok) throw new Error('Branding unavailable'); return response.json(); }).then(data => { if (active) setWelcome(current => ({...current,...data})); }).catch(() => {});
        window.addEventListener('workspace-theme', update);
        return () => { active = false; window.removeEventListener('workspace-theme', update); };
    }, []);
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
    const firstName = auth.user.name.split(' ')[0];
    const canManageTaskPhases = !auth.isClient;
    const canShowPrivateTaskDetails = !auth.isClient;

    const [showNotesModal, setShowNotesModal] = useState(false);
    const [avatarReady, setAvatarReady] = useState(!auth.user.avatar_url);
    const [actionTask, setActionTask] = useState<Task | null>(null);
    const [actionType, setActionType] = useState<TaskActionType | null>(null);
    const [actionNotes, setActionNotes] = useState('');

    const openActionModal = (task: Task, type: TaskActionType) => {
        setActionTask(task);
        setActionType(type);
        setActionNotes(task.notes || '');
        setShowNotesModal(true);
    };

    const closeActionModal = () => {
        setShowNotesModal(false);
        setActionTask(null);
        setActionType(null);
        setActionNotes('');
    };

    const submitAction = (event: React.FormEvent) => {
        event.preventDefault();

        if (!actionTask || !actionType) {
            return;
        }

        const payload = { notes: actionNotes };
        const options = {
            preserveScroll: true,
            onSuccess: () => closeActionModal(),
        };

        if (actionType === 'prepare') {
            router.post(`/clients-calendar/tasks/${actionTask.id}/prepare`, payload, options);
            return;
        }

        if (actionType === 'production') {
            router.post(`/clients-calendar/tasks/${actionTask.id}/produce`, payload, options);
            return;
        }

        if (actionType === 'cgi') {
            router.post(`/clients-calendar/tasks/${actionTask.id}/cgi`, payload, options);
            return;
        }

        router.put(`/clients-calendar/tasks/${actionTask.id}/complete`, payload, options);
    };

    return (
        <AuthenticatedLayout chrome={false} title="Dashboard" data-ui-title="copy-69ef05c5a5cc">
            <Head title="Dashboard" data-ui-title="copy-69ef05c5a5cc" />

            <div className="workspace-dashboard">
            <div className="dashboard-welcome">
                <div className="dashboard-profile-avatar" data-image-ready={avatarReady}>
                    {auth.user.avatar_url ? <img src={auth.user.avatar_url} loading="eager" fetchPriority="high" onLoad={event => { void event.currentTarget.decode().catch(() => {}).then(() => setAvatarReady(true)); }} onError={() => setAvatarReady(true)} alt={`${auth.user.name} profile`} /> : auth.user.name.split(' ').map(part => part[0]).join('').toUpperCase().slice(0, 2)}
                </div>
                <div>
                    <h1 className="dashboard-greeting" style={{color:welcome.dashboard_use_primary === '1' ? welcome.primary_color : welcome.dashboard_title_color}}>{welcome.dashboard_title.replaceAll('{greeting}', greeting).replaceAll('{name}', firstName)}</h1>
                    <p className="dashboard-subtitle" style={{color:welcome.dashboard_subtitle_color}}>{welcome.dashboard_subtitle.replaceAll('{greeting}', greeting).replaceAll('{name}', firstName)}</p>
                </div>
                <button type="button" className={'dashboard-reminder-jump' + (calendarReminders.length ? ' is-active' : '')} disabled={!calendarReminders.length} aria-label={calendarReminders.length ? `${calendarReminders.length} active reminders. Show reminders` : 'No active reminders'} title={calendarReminders.length ? 'Show reminders' : 'No active reminders'} onClick={() => {
                    const section = document.querySelector<HTMLElement>('.workspace-dashboard .calendar-reminders');
                    section?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
                    section?.focus({ preventScroll: true });
                }}><AlarmClock size={21} aria-hidden="true" />{calendarReminders.length > 0 && <span>{calendarReminders.length}</span>}</button>
            </div>

            <DashboardWeather />

            <div className="stats-grid">
                <StatCard label="Today's Tasks" value={stats.total_today} />
                <StatCard label="Completed" value={stats.completed_today} />
                <StatCard label="Pending" value={stats.pending_today} />
                <StatCard label="Monthly posts" value={stats.total_month} />
            </div>


            <div className="dashboard-columns">
                <DayColumn reminders={calendarReminders.filter(item => item.remind_at.startsWith(reminderDates?.yesterday))} reminderTaskIds={reminderTaskIds} title="Yesterday" tasks={yesterdayTasks} count={stats.total_yesterday} emptyText="No tasks yesterday" onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} data-ui-title="copy-a50582d6b402" />
                <DayColumn reminders={calendarReminders.filter(item => item.remind_at.startsWith(reminderDates?.today))} reminderTaskIds={reminderTaskIds} title="Today" tasks={todayTasks} count={stats.total_today} emptyText="No tasks today" highlight onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} data-ui-title="copy-919bebf2613d" />
                <DayColumn reminders={calendarReminders.filter(item => item.remind_at.startsWith(reminderDates?.tomorrow))} reminderTaskIds={reminderTaskIds} title="Tomorrow" tasks={tomorrowTasks} count={stats.total_tomorrow} emptyText="No tasks tomorrow" onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} data-ui-title="copy-89f3f12c9f97" />
            </div>
            <CalendarReminders reminders={calendarReminders} showEmpty withClock />

            {canManageTaskPhases && showNotesModal && actionTask && actionType && (
                <div className="modal-backdrop" onClick={closeActionModal}>
                    <div className="modal" onClick={event => event.stopPropagation()} style={{ maxWidth: '420px' }}>
                        <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {actionType === 'prepare' && <span data-ui-copy="copy-449bdd882f9d">{"Complete Prepare Day"}</span>}
                            {actionType === 'post' && <span data-ui-copy="copy-f69aada9ce6f">{"Complete Post Day"}</span>}
                            {actionType === 'production' && <span data-ui-copy="copy-a7ca64660cca">{"Complete Production Day"}</span>}
                            {actionType === 'cgi' && <span data-ui-copy="copy-41fa628acb8f">{"Complete CGI Day"}</span>}
                        </h3>
                        <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginBottom: '20px' }}><span data-ui-copy="copy-a771865272e5">You are marking </span><strong>{actionTask.client?.name}</strong><span data-ui-copy="copy-bd67d2aa1c61">&apos;s task as </span>{getTaskActionPastTense(actionType)}.
                        </p>
                        <form onSubmit={submitAction}>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-db9a08476efa">Add a Note (Optional)</label>
                                <textarea className="form-textarea" value={actionNotes} onChange={event => setActionNotes(event.target.value)} rows={4} autoFocus />
                            </div>
                            <div className="modal-actions" style={{ marginTop: '24px' }}>
                                <button type="button" className="btn btn-secondary" onClick={closeActionModal} data-ui-copy="copy-e2f579344700">Cancel</button>
                                <button type="submit" className="btn btn-primary">
                                    {actionType === 'prepare' && <span data-ui-copy="copy-dcfbe52c869d">{"Confirm Prepare"}</span>}
                                    {actionType === 'post' && <span data-ui-copy="copy-a671131c3cb0">{"Confirm Post"}</span>}
                                    {actionType === 'production' && <span data-ui-copy="copy-82ccf2214d28">{"Confirm Production"}</span>}
                                    {actionType === 'cgi' && <span data-ui-copy="copy-f1ff69ea98e5">{"Confirm CGI"}</span>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            </div>
        </AuthenticatedLayout>
    );
}

function StatCard({ label, value }: { label: string; value: number }) {
    return (
        <div className={`stat-card ${label === "Completed" ? "stat-completed" : label === "Pending" ? "stat-pending" : ""}`}>
            <div>
                <div className="stat-value"><CountUp value={value} /></div>
                <div className="stat-label">{label}</div>
            </div>
        </div>
    );
}

function DayColumn({
    reminders,
    reminderTaskIds,
    title,
    tasks,
    count,
    emptyText,
    highlight = false,
    onAction,
    canManageTaskPhases,
    canShowPrivateTaskDetails,
}: {
    reminders: CalendarReminder[];
    reminderTaskIds: number[];
    title: string;
    tasks: Task[];
    count: number;
    emptyText: string;
    highlight?: boolean;
    onAction: (task: Task, type: TaskActionType) => void;
    canManageTaskPhases: boolean;
    canShowPrivateTaskDetails: boolean;
}) {
    return (
        <div className="card" style={highlight ? { borderColor: 'var(--color-border-gold)' } : undefined}>
            <div className="card-header">
                <h3 className="card-title" style={{ color: highlight ? 'var(--color-text-gold)' : undefined }}>{title}</h3>
                <span className="badge badge-gold"><CountUp value={count} /></span>
            </div>

            {tasks.length > 0 ? (
                <div style={{ display: 'grid', gap: '8px' }}>
                    {tasks.map(task => (
                        <TaskRow key={`${title}-${task.id}-${task.cgi_date || task.production_date || task.scheduled_date || task.prepare_date || task.id}`} task={task} reminderActive={reminderTaskIds.includes(task.id)} onAction={onAction} compact canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} />
                    ))}
                </div>
            ) : (
                <div className="empty-state" style={{ padding: '32px 16px' }}>
                    <div className="empty-state-icon"><Icon name="inbox" size={40} /></div>
                    <div className="empty-state-title">{emptyText}</div>
                </div>
            )}
        </div>
    );
}

function TaskRow({
    task,
    reminderActive,
    onAction,
    compact = false,
    canManageTaskPhases,
    canShowPrivateTaskDetails,
}: {
    task: Task;
    reminderActive: boolean;
    onAction: (task: Task, type: TaskActionType) => void;
    compact?: boolean;
    canManageTaskPhases: boolean;
    canShowPrivateTaskDetails: boolean;
}) {
    const [expanded, setExpanded] = useState(false);
    const savedReminder = usePage<DashboardProps>().props.taskReminderTimes?.[String(task.id)];
    const [reminderOpen, setReminderOpen] = useState(false);
    const [reminderDate, setReminderDate] = useState('');
    const [reminderTime, setReminderTime] = useState('');
    const [reminderSaved, setReminderSaved] = useState(false);
    useEffect(() => {
        if (!reminderSaved) return;
        const timer = window.setTimeout(() => setReminderSaved(false), 4000);
        return () => window.clearTimeout(timer);
    }, [reminderSaved]);
    const [reminderError, setReminderError] = useState('');
    const mode = getTaskMode(task);

    return (
        <div
            className={`task-card ${isTaskEffectivelyCompleted(task) ? 'completed' : ''}`}
            style={{ cursor: canShowPrivateTaskDetails ? 'pointer' : 'default', flexDirection: 'column', alignItems: 'stretch' }}
            onClick={() => canShowPrivateTaskDetails && setExpanded(value => !value)}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%' }}>
                <ClientPrimaryLogo client={task.client} size="sm" />

                <div className="task-info">
                    <div className="task-client-name">{task.client?.name || <span data-ui-copy="copy-d84505a26744">{"Unknown"}</span>}</div>
                    <div className="task-meta" style={{ flexWrap: 'wrap' }}>
                        {task.user && <span className="calendar-task-employee"><img src={task.user.avatar_url || '/clients-calendar/images/user-placeholder.svg'} alt=""/><span>{task.user.name}</span></span>}
                        {task.work_type && (
                            <span className="badge" style={{
                                background: `${task.work_type.color}18`,
                                color: task.work_type.slug === 'post' ? 'var(--workspace-primary)' : task.work_type.color,
                                border: `1px solid ${task.work_type.color}30`,
                                fontSize: '11px',
                            }}>
                                {task.work_type.name}
                            </span>
                        )}
                        {mode !== 'post' && <span className="badge" style={{
                            background: `color-mix(in srgb, ${getTaskModeColor(mode)} 9.41%, transparent)`,
                            color: getTaskModeColor(mode),
                            border: `1px solid color-mix(in srgb, ${getTaskModeColor(mode)} 18.82%, transparent)`,
                            fontSize: '11px',
                        }}>
                            {getTaskModeLabel(mode)}
                        </span>}
                        {renderScheduleBadges(task)}
                    </div>
                </div>

                <button type="button" aria-label="Set task reminder" title="Set task reminder" className={'task-reminder-button' + (reminderActive ? ' is-active' : '')} aria-expanded={reminderOpen} onClick={event => { event.stopPropagation(); if (!reminderOpen && savedReminder) { setReminderDate(savedReminder.slice(0, 10)); setReminderTime(savedReminder.slice(11, 16)); } setReminderOpen(!reminderOpen); }}><AlarmClock size={17} /></button>

            </div>

            {reminderSaved && <span className="task-reminder-saved" role="status">Reminder scheduled. You will be notified at the selected time.</span>}
            <div className={reminderOpen ? 'task-reminder-panel is-open' : 'task-reminder-panel'} inert={!reminderOpen}><form onClick={event => event.stopPropagation()} onSubmit={event => {
                event.preventDefault();
                const date = new Date(reminderDate + 'T' + reminderTime + ':00+03:00');
                if (!reminderDate || !reminderTime || !Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) { setReminderError('Choose a future date and time.'); return; }
                router.post('/clients-calendar/tasks/' + task.id + '/reminder', { remind_at: date.toISOString() }, { preserveScroll: true, onSuccess: () => { setReminderOpen(false); setReminderError(''); setReminderSaved(true); }, onError: errors => setReminderError(Object.values(errors)[0] || 'Could not save reminder.') });
            }} className="task-reminder-form">
                <div className="task-reminder-heading"><AlarmClock size={16} aria-hidden="true" /> {reminderActive ? 'Scheduled reminder' : 'Set a reminder'}</div><p className="task-reminder-copy">Choose a date and time for this task.</p><label>Date <input type="date" required value={reminderDate} onChange={event => setReminderDate(event.target.value)} /></label><label>Time <input type="time" required value={reminderTime} onChange={event => setReminderTime(event.target.value)} /></label>
                <button type="submit" className="btn btn-secondary">{reminderActive ? 'Update reminder' : 'Set reminder'}</button>
                {reminderError && <span role="alert">{reminderError}</span>}
            </form></div>

            {canShowPrivateTaskDetails && expanded && (
                <div className="dashboard-task-notes" style={{
                    marginTop: compact ? '10px' : '12px',
                    padding: '12px',
                    background: 'var(--color-bg-input)',
                    borderRadius: '8px',
                    fontSize: '13px',
                    border: '1px solid var(--color-border-light)',
                    color: task.notes ? 'var(--color-text-secondary)' : 'var(--color-text-muted)',
                    fontStyle: task.notes ? 'normal' : 'italic',
                    whiteSpace: 'pre-wrap',
                }}>
                    {task.notes || <span data-ui-copy="copy-fc7dfa96cdbe">{"No notes provided for this task."}</span>}
                </div>
            )}
        </div>
    );
}

function renderScheduleBadges(task: Task) {
    const badges: React.ReactNode[] = [];

    if (task.prepare_date) {
                badges.push(
                    <span key="prepare" className="badge" style={{ fontSize: '10px' }}><span data-ui-copy="copy-35dc93570fc6">Preparing Day: </span>{new Date(task.prepare_date).toLocaleDateString()}
                    </span>
                );
    }

    if (task.production_date) {
        badges.push(
            <span key="production" className="badge" style={{ fontSize: '10px' }}><span data-ui-copy="copy-aa1008824b0e">Production: </span>{new Date(task.production_date).toLocaleDateString()}
            </span>
        );
    }

    if (task.cgi_date) {
        badges.push(
            <span key="cgi" className="badge" style={{ fontSize: '10px', background: 'rgba(249, 115, 22, 0.18)', color: "var(--ui-color-367909d8ce,#F97316)", border: '1px solid rgba(249, 115, 22, 0.32)' }}><span data-ui-copy="copy-6ef5490ea5a7">CGI Day: </span>{new Date(task.cgi_date).toLocaleDateString()}
            </span>
        );
    }

    return badges;
}

function renderActionButtons(task: Task, mode: ReturnType<typeof getTaskMode>, onAction: (task: Task, type: TaskActionType) => void, canManageTaskPhases: boolean) {
    if (!canManageTaskPhases) {
        return [];
    }

    const buttons: React.ReactNode[] = [];

    if ((mode === 'prepare' || mode === 'both') && getTaskPhaseStatus(task, 'prepare') === 'pending' && (task.can_complete_phases?.includes('prepare') ?? false)) {
        buttons.push(
            <button key="prepare" className="btn btn-ghost btn-icon" title="Complete Prepare" onClick={event => { event.stopPropagation(); onAction(task, 'prepare'); }} data-ui-title="copy-ca7f26b6a32e">
                <Icon name="edit" />
            </button>
        );
    }

    if ((mode === 'post' || mode === 'both') && getTaskPhaseStatus(task, 'post') === 'pending' && (task.can_complete_phases?.includes('post') ?? false)) {
        buttons.push(
            <button key="post" className="btn btn-ghost btn-icon" title="Complete Post" onClick={event => { event.stopPropagation(); onAction(task, 'post'); }} data-ui-title="copy-c559473b2b83">
                <Icon name="check" />
            </button>
        );
    }

    if (mode === 'production' && getTaskPhaseStatus(task, 'production') === 'pending' && (task.can_complete_phases?.includes('production') ?? false)) {
        buttons.push(
            <button key="production" className="btn btn-ghost btn-icon" title="Complete Production" onClick={event => { event.stopPropagation(); onAction(task, 'production'); }} data-ui-title="copy-89d8cc2afdbf">
                <Icon name="film" />
            </button>
        );
    }

    if (mode === 'cgi' && getTaskPhaseStatus(task, 'cgi') === 'pending' && (task.can_complete_phases?.includes('cgi') ?? false)) {
        buttons.push(
            <button key="cgi" className="btn btn-ghost btn-icon" title="Complete CGI" onClick={event => { event.stopPropagation(); onAction(task, 'cgi'); }} style={{ color: "var(--ui-color-367909d8ce,#F97316)" }} data-ui-copy="copy-7cd1e49d82a8" data-ui-title="copy-73f01652063c">
                ◈
            </button>
        );
    }

    return buttons;
}
import Icon from '@/Components/Icon';
