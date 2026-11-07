import ClientPrimaryLogo from '@/Components/ClientPrimaryLogo';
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
import { useState } from 'react';

interface DashboardProps extends PageProps {
    todayTasks: Task[];
    yesterdayTasks: Task[];
    tomorrowTasks: Task[];
    monthTasks: Task[];
    stats: {
        total_today: number;
        completed_today: number;
        pending_today: number;
        total_yesterday: number;
        total_tomorrow: number;
        total_month: number;
        total_cgi_month: number;
        active_clients: number;
    };
}

export default function Dashboard() {
    const { todayTasks, yesterdayTasks, tomorrowTasks, monthTasks, stats, auth } = usePage<DashboardProps>().props;
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
    const firstName = auth.user.name.split(' ')[0];
    const canManageTaskPhases = !auth.isClient;
    const canShowPrivateTaskDetails = !auth.isClient;

    const [showNotesModal, setShowNotesModal] = useState(false);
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
        <AuthenticatedLayout title="Dashboard">
            <Head title="Dashboard" />

            <div className="dashboard-welcome">
                <Link href="/clients-calendar/profile" className="dashboard-profile-avatar" aria-label="View your profile">
                    {auth.user.avatar_url ? <img src={auth.user.avatar_url} alt={`${auth.user.name} profile`} /> : auth.user.name.split(' ').map(part => part[0]).join('').toUpperCase().slice(0, 2)}
                </Link>
                <div>
                    <h1 className="dashboard-greeting">{greeting}, {firstName}!</h1>
                    <p className="dashboard-subtitle">Here&apos;s your work overview.</p>
                </div>
            </div>

            <div className="stats-grid">
                <StatCard label="Today's Tasks" value={stats.total_today} />
                <StatCard label="Completed" value={stats.completed_today} />
                <StatCard label="Pending" value={stats.pending_today} />
                <StatCard label="Posting Days" value={stats.total_month} />
                <StatCard label="CGI Days" value={stats.total_cgi_month} />
            </div>

            {auth.isSuperAdmin && <section className="card telegram-dashboard-card"><div><h2 className="card-title">Production alerts · Telegram</h2><p className="telegram-help">Manage your bot, user/group/channel destinations, status rules, retries and delivery logs.</p></div><Link className="btn btn-secondary" href="/clients-calendar/settings/telegram">Configure Telegram</Link></section>}

            <div className="dashboard-columns">
                <DayColumn title="Yesterday" tasks={yesterdayTasks} count={stats.total_yesterday} emptyText="No tasks yesterday" onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} />
                <DayColumn title="Today" tasks={todayTasks} count={stats.total_today} emptyText="No tasks today" highlight onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} />
                <DayColumn title="Tomorrow" tasks={tomorrowTasks} count={stats.total_tomorrow} emptyText="No tasks tomorrow" onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} />
            </div>

            <div className="card">
                <div className="card-header">
                    <h3 className="card-title">This Month Overview</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span className="badge badge-gold">{stats.total_month} posting days</span>
                        <span className="badge" style={{ background: 'rgba(249, 115, 22, 0.18)', color: '#F97316', border: '1px solid rgba(249, 115, 22, 0.32)' }}>
                            {stats.total_cgi_month} CGI days
                        </span>
                    </div>
                </div>
                {monthTasks.length > 0 ? (
                    <div style={{ display: 'grid', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
                        {monthTasks.map(task => (
                            <TaskRow key={`${task.id}-${task.cgi_date || task.production_date || task.scheduled_date || task.prepare_date || task.id}`} task={task} onAction={openActionModal} canManageTaskPhases={canManageTaskPhases} canShowPrivateTaskDetails={canShowPrivateTaskDetails} />
                        ))}
                    </div>
                ) : (
                    <div className="empty-state">
                        <div className="empty-state-icon"><Icon name="inbox" size={40} /></div>
                        <div className="empty-state-title">No tasks this month</div>
                    </div>
                )}
            </div>

            {canManageTaskPhases && showNotesModal && actionTask && actionType && (
                <div className="modal-backdrop" onClick={closeActionModal}>
                    <div className="modal" onClick={event => event.stopPropagation()} style={{ maxWidth: '420px' }}>
                        <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {actionType === 'prepare' && 'Complete Prepare Day'}
                            {actionType === 'post' && 'Complete Post Day'}
                            {actionType === 'production' && 'Complete Production Day'}
                            {actionType === 'cgi' && 'Complete CGI Day'}
                        </h3>
                        <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginBottom: '20px' }}>
                            You are marking <strong>{actionTask.client?.name}</strong>&apos;s task as {getTaskActionPastTense(actionType)}.
                        </p>
                        <form onSubmit={submitAction}>
                            <div className="form-group">
                                <label className="form-label">Add a Note (Optional)</label>
                                <textarea className="form-textarea" value={actionNotes} onChange={event => setActionNotes(event.target.value)} rows={4} autoFocus />
                            </div>
                            <div className="modal-actions" style={{ marginTop: '24px' }}>
                                <button type="button" className="btn btn-secondary" onClick={closeActionModal}>Cancel</button>
                                <button type="submit" className="btn btn-primary">
                                    {actionType === 'prepare' && 'Confirm Prepare'}
                                    {actionType === 'post' && 'Confirm Post'}
                                    {actionType === 'production' && 'Confirm Production'}
                                    {actionType === 'cgi' && 'Confirm CGI'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}

function StatCard({ label, value }: { label: string; value: number }) {
    return (
        <div className="stat-card">
            <div>
                <div className="stat-value">{value}</div>
                <div className="stat-label">{label}</div>
            </div>
        </div>
    );
}

function DayColumn({
    title,
    tasks,
    count,
    emptyText,
    highlight = false,
    onAction,
    canManageTaskPhases,
    canShowPrivateTaskDetails,
}: {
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
                <span className="badge badge-gold">{count}</span>
            </div>

            {tasks.length > 0 ? (
                <div style={{ display: 'grid', gap: '8px' }}>
                    {tasks.map(task => (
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
                    <div className="task-client-name">{task.client?.name || 'Unknown'}</div>
                    <div className="task-meta" style={{ flexWrap: 'wrap' }}>
                        {task.work_type && (
                            <span className="badge" style={{
                                background: `${task.work_type.color}18`,
                                color: task.work_type.color,
                                border: `1px solid ${task.work_type.color}30`,
                                fontSize: '11px',
                            }}>
                                {task.work_type.name}
                            </span>
                        )}
                        <span className="badge" style={{
                            background: `${getTaskModeColor(mode)}18`,
                            color: getTaskModeColor(mode),
                            border: `1px solid ${getTaskModeColor(mode)}30`,
                            fontSize: '11px',
                        }}>
                            {getTaskModeLabel(mode)}
                        </span>
                        {renderScheduleBadges(task)}
                    </div>
                </div>

                {canManageTaskPhases && (
                    <div className="task-actions" style={{ display: 'flex', gap: '4px' }}>
                        {renderActionButtons(task, mode, onAction, canManageTaskPhases)}
                    </div>
                )}
            </div>

            {canShowPrivateTaskDetails && expanded && (
                <div style={{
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
                    {task.notes || 'No notes provided for this task.'}
                </div>
            )}
        </div>
    );
}

function renderScheduleBadges(task: Task) {
    const badges: React.ReactNode[] = [];

    if (task.prepare_date) {
                badges.push(
                    <span key="prepare" className="badge" style={{ fontSize: '10px' }}>
                        Preparing Day: {new Date(task.prepare_date).toLocaleDateString()}
                    </span>
                );
    }

    if (task.production_date) {
        badges.push(
            <span key="production" className="badge" style={{ fontSize: '10px' }}>
                Production: {new Date(task.production_date).toLocaleDateString()}
            </span>
        );
    }

    if (task.cgi_date) {
        badges.push(
            <span key="cgi" className="badge" style={{ fontSize: '10px', background: 'rgba(249, 115, 22, 0.18)', color: '#F97316', border: '1px solid rgba(249, 115, 22, 0.32)' }}>
                CGI Day: {new Date(task.cgi_date).toLocaleDateString()}
            </span>
        );
    }

    if (task.scheduled_date) {
                badges.push(
                    <span key="post" className="badge" style={{ fontSize: '10px' }}>
                        Posting Day: {new Date(task.scheduled_date).toLocaleDateString()}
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

    if ((mode === 'prepare' || mode === 'both') && getTaskPhaseStatus(task, 'prepare') === 'pending') {
        buttons.push(
            <button key="prepare" className="btn btn-ghost btn-icon" title="Complete Prepare" onClick={event => { event.stopPropagation(); onAction(task, 'prepare'); }}>
                <Icon name="edit" />
            </button>
        );
    }

    if ((mode === 'post' || mode === 'both') && getTaskPhaseStatus(task, 'post') === 'pending') {
        buttons.push(
            <button key="post" className="btn btn-ghost btn-icon" title="Complete Post" onClick={event => { event.stopPropagation(); onAction(task, 'post'); }}>
                <Icon name="check" />
            </button>
        );
    }

    if (mode === 'production' && getTaskPhaseStatus(task, 'production') === 'pending') {
        buttons.push(
            <button key="production" className="btn btn-ghost btn-icon" title="Complete Production" onClick={event => { event.stopPropagation(); onAction(task, 'production'); }}>
                <Icon name="film" />
            </button>
        );
    }

    if (mode === 'cgi' && getTaskPhaseStatus(task, 'cgi') === 'pending') {
        buttons.push(
            <button key="cgi" className="btn btn-ghost btn-icon" title="Complete CGI" onClick={event => { event.stopPropagation(); onAction(task, 'cgi'); }} style={{ color: '#F97316' }}>
                ◈
            </button>
        );
    }

    return buttons;
}
import Icon from '@/Components/Icon';
