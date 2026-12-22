import { iraqGreeting } from '@/lib/iraqGreeting';
import { orderTasksForViewer } from '@/lib/taskOrder';
import { playNotificationSound, unlockNotificationAudio } from '../../../../../src/notifications/sounds';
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
import { AlarmClock, Palette, Video, Layers } from 'lucide-react';
import DashboardAttendance from '@/Components/DashboardAttendance';
import StoriesBar, { type StoriesFeed } from '@/Components/StoriesBar';
import DashboardWeather from '@/Components/DashboardWeather';
import { CalendarReminders, type CalendarReminder } from '@/Components/CalendarReminders';

interface DashboardProps extends PageProps {
    dashboardDate: string;
    calendarReminders: CalendarReminder[];
    stories: StoriesFeed | null;
    reminderDates: { yesterday: string; today: string; tomorrow: string };
    todayTasks: Task[];
    yesterdayTasks: Task[];
    tomorrowTasks: Task[];
    stats: {
        posts_today: number; reels_today: number; posts_completed_today: number; reels_completed_today: number;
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
    const { todayTasks, yesterdayTasks, tomorrowTasks, stats, auth, appSettings, calendarReminders = [], reminderDates, dashboardDate, stories = null } = usePage<DashboardProps>().props;
    useEffect(() => {
        if (window.parent !== window) window.parent.postMessage({ type: 'viola:dashboard-ready' }, window.location.origin);
    }, []);
    const [welcome, setWelcome] = useState({ dashboard_title: '{greeting}, {name}!', dashboard_subtitle: 'The latest updates across Viola Workspace.', dashboard_title_color: '#f4e8be', dashboard_subtitle_color: '#a6a6a6', dashboard_use_primary: '1', primary_color: '#f4e8be', ...Object.fromEntries(Object.entries(appSettings || {}).filter(([key]) => key.startsWith('workspace_')).map(([key,value]) => [key.slice(10),value])) });
    useEffect(() => {
        let active = true;
        const update = (event: Event) => setWelcome(current => ({...current, ...(event as CustomEvent).detail}));
        fetch('/clients-calendar/workspace/branding', {headers:{Accept:'application/json'}}).then(response => { if (!response.ok) throw new Error('Branding unavailable'); return response.json(); }).then(data => { if (active) setWelcome(current => ({...current,...data})); }).catch(() => {});
        window.addEventListener('workspace-theme', update);
        return () => { active = false; window.removeEventListener('workspace-theme', update); };
    }, []);
    const [greeting, setGreeting] = useState(() => iraqGreeting());
    useEffect(() => {
        const update = () => setGreeting(iraqGreeting());
        const timer = window.setInterval(update, 60000);
        document.addEventListener('visibilitychange', update);
        window.addEventListener('workspace:resume', update);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', update);
            window.removeEventListener('workspace:resume', update);
        };
    }, []);
    const firstName = auth.user.name.split(' ')[0];
    const canManageTaskPhases = !auth.isClient;
    const canShowPrivateTaskDetails = !auth.isClient;

    const [showNotesModal, setShowNotesModal] = useState(false);
    const [avatarReady, setAvatarReady] = useState(!auth.user.avatar_url);
    const [actionTask, setActionTask] = useState<Task | null>(null);
    const [actionType, setActionType] = useState<TaskActionType | null>(null);
    const [actionNotes, setActionNotes] = useState('');

    const playReminderSound = async () => { try { await unlockNotificationAudio(); playNotificationSound('bell'); } catch { /* Audio unavailable; keep reminders accessible. */ } };
    useEffect(() => {
        const refresh = () => {
            if (document.hidden || document.documentElement.dataset.workspaceActive === 'false' || actionTask) return;
            router.reload({ only: ['stats', 'todayTasks', 'yesterdayTasks', 'tomorrowTasks', 'calendarReminders', 'reminderDates', 'dashboardDate', 'stories'] });
        };
        const timer = window.setInterval(refresh, 60000);
        window.addEventListener('workspace:resume', refresh);
        const onVisible = () => {
            const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
            const date = ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
            if (date !== dashboardDate) refresh();
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => { window.clearInterval(timer); window.removeEventListener('workspace:resume', refresh); document.removeEventListener('visibilitychange', onVisible); };
    }, [dashboardDate, actionTask]);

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
                    <p className="dashboard-subtitle dashboard-subtitle-rotating" style={{color:welcome.dashboard_subtitle_color}}>
                        <span className="sr-only">Your workspace at a glance.</span>
                        {['Your workspace at a glance.', 'See what’s happening today.', 'Keep your ideas moving.'].map(message => (
                            <span key={message} aria-hidden="true">{message}</span>
                        ))}
                    </p>
                </div>
                {calendarReminders.length > 0 && <div className="dashboard-reminder-tools">
                <button type="button" className="dashboard-reminder-jump is-active" aria-label={`${calendarReminders.length} active reminders. Show reminders`} title="Show reminders" onClick={() => {
                    void playReminderSound();
                    const section = document.querySelector<HTMLElement>('.workspace-dashboard .calendar-reminders');
                    section?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
                    section?.focus({ preventScroll: true });
                }}><AlarmClock size={21} aria-hidden="true" /><span>{calendarReminders.length}</span></button></div>}
            </div>

            <StoriesBar initial={stories} />

            {!!auth.user.attendance_employee_id && (
                <DashboardAttendance key={auth.user.id} />
            )}
            <DashboardWeather />

            <div className="stats-grid">
                <StatCard label="Today’s designs" value={stats.posts_today} accent="#facc15" />
                <StatCard label="Today’s reels" value={stats.reels_today} accent="#fb4b55" />
                <StatCard label="Designs completed" value={stats.posts_completed_today} />
                <StatCard label="Reels completed" value={stats.reels_completed_today} />
            </div>


            <div className="dashboard-columns">
                <DayColumn reminders={calendarReminders.filter(item => item.remind_at.startsWith(reminderDates?.yesterday))} title="Yesterday" tasks={yesterdayTasks} count={stats.total_yesterday} emptyText="No tasks yesterday" onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} data-ui-title="copy-a50582d6b402" />
                <DayColumn reminders={calendarReminders.filter(item => item.remind_at.startsWith(reminderDates?.today))} title="Today" tasks={todayTasks} count={stats.total_today} emptyText="No tasks today" highlight onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} data-ui-title="copy-919bebf2613d" />
                <DayColumn reminders={calendarReminders.filter(item => item.remind_at.startsWith(reminderDates?.tomorrow))} title="Tomorrow" tasks={tomorrowTasks} count={stats.total_tomorrow} emptyText="No tasks tomorrow" onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} data-ui-title="copy-89f3f12c9f97" />
            </div>
            <CalendarReminders reminders={calendarReminders} withClock />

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

function StatCard({ label, value, accent }: { label: string; value: number; accent?: string }) {
    return (
        <div style={accent ? { background: `${accent}14`, borderColor: `${accent}40` } : undefined} className={`stat-card ${label.toLowerCase().includes("completed") ? "stat-completed" : label === "Pending" ? "stat-pending" : ""}`}>
            <div>
                <div className="stat-value" style={accent ? { color: accent } : undefined}><CountUp value={value} /></div>
                <div className="stat-label">{label}</div>
            </div>
        </div>
    );
}

function DayColumn({
    reminders,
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
    title: string;
    tasks: Task[];
    count: number;
    emptyText: string;
    highlight?: boolean;
    onAction: (task: Task, type: TaskActionType) => void;
    canManageTaskPhases: boolean;
    canShowPrivateTaskDetails: boolean;
}) {
    const { auth } = usePage<DashboardProps>().props;
    return (
        <div className="card" style={highlight ? { borderColor: 'var(--color-border-gold)' } : undefined}>
            <div className="card-header">
                <h3 className="card-title" style={{ color: highlight ? 'var(--color-text-gold)' : undefined }}>{title}</h3>
                <span className="badge badge-gold"><CountUp value={count} /></span>
            </div>

            {tasks.length > 0 ? (
                <div style={{ display: 'grid', gap: '8px' }}>
                    {(auth.isClient ? tasks : orderTasksForViewer(tasks, auth.user)).map(task => (
                        <TaskRow key={`${title}-${task.id}-${task.cgi_date || task.production_date || task.scheduled_date || task.prepare_date || task.id}`} task={task} onAction={onAction} compact canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} />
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
    onAction,
    compact = false,
    canManageTaskPhases,
    canShowPrivateTaskDetails,
}: {
    task: Task;
    onAction: (task: Task, type: TaskActionType) => void;
    compact?: boolean;
    canManageTaskPhases: boolean;
    canShowPrivateTaskDetails: boolean;
}) {
    const [expanded, setExpanded] = useState(false);
    const canExpandNotes = canShowPrivateTaskDetails && Boolean(task.notes?.trim());
    const mode = getTaskMode(task);

    return (
        <div
            className={`task-card ${/reel|video/i.test((task.work_type?.slug || "") + (task.work_type?.name || "")) ? "task-accent-reel" : /design|post|stor/i.test((task.work_type?.slug || "") + (task.work_type?.name || "")) ? "task-accent-design" : ""} ${isTaskEffectivelyCompleted(task) ? 'completed' : ''}`}
            style={{ cursor: canShowPrivateTaskDetails ? 'pointer' : 'default', flexDirection: 'column', alignItems: 'stretch' }}
            onClick={canExpandNotes ? () => setExpanded(value => !value) : undefined}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%' }}>
                <ClientPrimaryLogo client={task.client} size="sm" />

                <div className="task-info">
                    <div className="task-client-name">{task.client?.name || <span data-ui-copy="copy-d84505a26744">{"Unknown"}</span>}</div>
                    <div className="task-meta" style={{ flexWrap: 'wrap' }}>
                        <span className="task-assignee-group">{(task.assignees?.length ? task.assignees : task.user ? [task.user] : []).map(member => <span key={member.id} className="calendar-task-employee" title={member.name}><img loading="lazy" decoding="async" src={member.avatar_url || '/clients-calendar/images/user-placeholder.svg'} alt={member.name}/>{(!task.assignees || task.assignees.length < 2) && <span>{member.name}</span>}</span>)}</span>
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

                {task.work_type && (() => {
                    const type = `${task.work_type.slug} ${task.work_type.name}`.toLowerCase();
                    const video = /reel|video/.test(type);
                    const design = /design|post/.test(type);
                    const WorkIcon = video ? Video : design ? Palette : Layers;
                    return <span className={`dashboard-work-type-icon ${video ? 'is-video' : design ? 'is-design' : ''}`} role="img" aria-label={task.work_type.name} title={task.work_type.name}><WorkIcon size={19} aria-hidden="true" /></span>;
                })()}

            </div>

            {canExpandNotes && expanded && (
                <div className="dashboard-task-notes" style={{
                    marginTop: compact ? '10px' : '12px',
                    padding: '12px',
                    background: 'var(--color-bg-input)',
                    borderRadius: '8px',
                    fontSize: '13px',
                    border: '1px solid var(--color-border-light)',
                    color: 'var(--color-text-secondary)',
                    whiteSpace: 'pre-wrap',
                }}>
                    {task.notes}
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
