import ConfirmModal from '@/Components/ConfirmModal';
import ClientPrimaryLogo from '@/Components/ClientPrimaryLogo';
import TaskFormFields, {
    buildTaskFormData,
    createEmptyTaskForm,
    TaskFormController,
    TaskFormData,
} from '@/Components/TaskFormFields';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import {
    getTaskMode,
    getTaskModeColor,
    getTaskModeLabel,
    getTaskModeStatus,
    getTaskPhaseStatus,
    getTaskActionPastTense,
    hasAnyCompletedTaskPhase,
    TaskActionType,
    TaskMode,
} from '@/lib/taskMode';
import { Client, PageProps, Task, User, WorkType } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Icon from '@/Components/Icon';

interface TasksProps extends PageProps {
    tasks: {
        data: Task[];
        current_page: number;
        last_page: number;
        from?: number | null;
        to?: number | null;
        total?: number;
    };
    clients: Client[];
    workTypes: WorkType[];
    employees: User[];
    filters: Record<string, string>;
}

const PHASE_FILTER_OPTIONS: Array<{ value: TaskMode; label: string }> = [
    { value: 'post', label: 'Post date' },
    { value: 'prepare', label: 'Preparing Day' },
    { value: 'both', label: 'Both' },
    { value: 'production', label: 'Production Day' },
];

const DATE_FILTER_OPTIONS = [
    { value: 'today', label: 'Today' },
    { value: 'tomorrow', label: 'Tomorrow' },
    { value: 'this_week', label: 'This Week' },
    { value: 'this_month', label: 'This Month' },
    { value: 'all', label: 'All Dates' },
];

const PER_PAGE_OPTIONS = ['10', '20', '50', '100'];

export default function TasksIndex() {
    const { tasks, clients, workTypes, employees, filters, auth } = usePage<TasksProps>().props;
    const activePhase = (filters.phase_filter as TaskMode) || 'post';
    const activePhaseLabel = getTaskModeLabel(activePhase);
    const visibleCount = tasks.data.length;
    const totalCount = tasks.total ?? visibleCount;
    const rangeLabel = visibleCount > 0 && tasks.from && tasks.to
        ? `Showing ${tasks.from}-${tasks.to} of ${totalCount} ${activePhaseLabel} items`
        : `Showing ${visibleCount} of ${totalCount} ${activePhaseLabel} items`;
    const [showModal, setShowModal] = useState(false);
    const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
    const [showNotesModal, setShowNotesModal] = useState(false);
    const [actionTask, setActionTask] = useState<Task | null>(null);
    const [actionType, setActionType] = useState<TaskActionType | null>(null);
    const [actionNotes, setActionNotes] = useState('');
    const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
    const [confirmRevert, setConfirmRevert] = useState<{ task: Task; phase: TaskActionType } | null>(null);

    const form = useForm<TaskFormData>(createEmptyTaskForm(activePhase));

    const handleFilter = (key: string, value: string) => {
        router.get('/clients-calendar/tasks', {
            ...filters,
            page: undefined,
            [key]: value || undefined,
        }, {
            preserveState: true,
            replace: true,
        });
    };

    const openCreateModal = () => {
        form.clearErrors();
        form.setData(createEmptyTaskForm(activePhase));
        setTaskToEdit(null);
        setShowModal(true);
    };

    const openEditModal = (task: Task) => {
        form.clearErrors();
        form.setData(buildTaskFormData(task));
        setTaskToEdit(task);
        setShowModal(true);
    };

    const closeTaskModal = () => {
        setShowModal(false);
        setTaskToEdit(null);
        form.reset();
        form.clearErrors();
    };

    const submitTask = (event: React.FormEvent) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => closeTaskModal(),
        };

        if (taskToEdit) {
            form.put(`/clients-calendar/tasks/${taskToEdit.id}`, options);
            return;
        }

        form.post('/clients-calendar/tasks', options);
    };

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

    const deleteTask = () => {
        if (!taskToDelete) {
            return;
        }

        router.delete(`/clients-calendar/tasks/${taskToDelete.id}`, {
            preserveScroll: true,
            onSuccess: () => setTaskToDelete(null),
        });
    };

    const revertTaskPhase = () => {
        if (!confirmRevert) {
            return;
        }

        router.put(`/clients-calendar/tasks/${confirmRevert.task.id}/revert`, {
            phase: confirmRevert.phase,
        }, {
            preserveScroll: true,
            onSuccess: () => setConfirmRevert(null),
        });
    };

    return (
        <AuthenticatedLayout title="Tasks" data-ui-title="copy-d137987c96c7">
            <Head title="Tasks" data-ui-title="copy-d137987c96c7" />

            <section className="task-workspace">
                <header className="task-workspace-heading"><div><h1 data-ui-copy="copy-d4f6c5b469ae">Tasks</h1><p>{totalCount}<span data-ui-copy="copy-7f132622d23c">tasks · </span>{activePhaseLabel}</p></div>
                    {auth.isSuperAdmin && <button className="btn btn-primary" onClick={openCreateModal}><Icon name="plus" /><span data-ui-copy="copy-63c71c9bf3d8">New Task</span></button>}
                </header>
                <div className="task-primary-filters">
                    <label><span className="form-label" data-ui-copy="copy-a4e7fc54a784">Schedule</span><select aria-label="Task schedule type" className="form-select" value={activePhase} onChange={e => handleFilter('phase_filter', e.target.value)} data-ui-aria-label="copy-ea5f14c91cea">{PHASE_FILTER_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                    <label><span className="form-label" data-ui-copy="copy-a4fc003f7312">Date range</span><select className="form-select" value={filters.date_filter || 'today'} onChange={e => handleFilter('date_filter', e.target.value)}>{DATE_FILTER_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                    <label><span className="form-label" data-ui-copy="copy-3911314d0171">Status</span><select className="form-select" value={filters.status || ''} onChange={e => handleFilter('status', e.target.value)}><option value="" data-ui-copy="copy-e7e15347e18d">All statuses</option><option value="pending" data-ui-copy="copy-3fdf28ab7f02">Pending</option><option value="completed" data-ui-copy="copy-de1873457b16">Completed</option></select></label>
                    <label><span className="form-label" data-ui-copy="copy-f1cb796893b8">Rows per page</span><select className="form-select" value={filters.per_page || '20'} onChange={e => handleFilter('per_page', e.target.value)}>{PER_PAGE_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
                </div>
                <details className="task-extra-filters" open={Boolean(filters.client_id || filters.work_type_id || filters.user_id)}>
                    <summary data-ui-copy="copy-ba812d895bea">More filters</summary><div className="task-secondary-filters">
                        <label><span className="form-label" data-ui-copy="copy-28d410b81c90">Client</span><select className="form-select" value={filters.client_id || ''} onChange={e => handleFilter('client_id', e.target.value)}><option value="" data-ui-copy="copy-e5587120d7db">All clients</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
                        <label><span className="form-label" data-ui-copy="copy-3c7c052523c1">Work type</span><select className="form-select" value={filters.work_type_id || ''} onChange={e => handleFilter('work_type_id', e.target.value)}><option value="" data-ui-copy="copy-bf7b56a719b1">All types</option>{workTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
                        {auth.isSuperAdmin && <label><span className="form-label" data-ui-copy="copy-5aa224135223">Employee</span><select className="form-select" value={filters.user_id || ''} onChange={e => handleFilter('user_id', e.target.value)}><option value="" data-ui-copy="copy-53fd8ab99bfd">All employees</option>{employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>}
                    </div>
                </details>
                <div className="task-result-summary"><span>{rangeLabel}</span><button className="btn btn-ghost btn-sm" onClick={() => router.get('/clients-calendar/tasks', { phase_filter: activePhase, date_filter: 'today' })} data-ui-copy="copy-cfba64636123">Reset filters</button></div>
            </section>

            <div className="table-container management-table-desktop tasks-workspace-table">
                <table>
                    <thead>
                        <tr>
                            <th data-ui-copy="copy-28d410b81c90">Client</th>
                            <th data-ui-copy="copy-4f3ee81bdffc">Type</th>
                            <th data-ui-copy="copy-f06bb1c03e2c">Date</th>
                            {auth.isSuperAdmin && <th data-ui-copy="copy-5aa224135223">Employee</th>}
                            <th data-ui-copy="copy-3911314d0171">Status</th>
                            <th data-ui-copy="copy-8378c15a4695">Notes</th>
                            <th data-ui-copy="copy-3abe8ab26e84">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tasks.data.length > 0 ? tasks.data.map(task => (
                            <tr key={task.id}>
                                <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <ClientPrimaryLogo client={task.client} size="sm" />
                                        <div>
                                            <div style={{ fontWeight: 700 }}>{task.client?.name}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{getTaskModeLabel(getTaskMode(task))}</div>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        {task.work_type && (
                                            <span className="badge" style={{
                                                width: 'fit-content',
                                                background: `${task.work_type.color}18`,
                                                color: task.work_type.slug === 'post' ? 'var(--workspace-primary)' : task.work_type.color,
                                                border: `1px solid ${task.work_type.color}35`,
                                            }}>
                                                {task.work_type.name}
                                            </span>
                                        )}
                                        <span className="badge" style={{
                                            width: 'fit-content',
                                            background: `color-mix(in srgb, ${getTaskModeColor(getTaskMode(task))} 12.55%, transparent)`,
                                            color: getTaskModeColor(getTaskMode(task)),
                                            border: `1px solid color-mix(in srgb, ${getTaskModeColor(getTaskMode(task))} 20.78%, transparent)`,
                                        }}>
                                            {getTaskModeLabel(getTaskMode(task))}
                                        </span>
                                    </div>
                                </td>
                                <td>{renderTaskDateCell(task, activePhase)}</td>
                                {auth.isSuperAdmin && <td>{task.user?.name || '—'}</td>}
                                <td>{renderTaskStatusCell(task, activePhase)}</td>
                                <td style={{ maxWidth: '220px' }}>
                                    <span className="truncate" style={{ display: 'block' }}>{task.notes || '—'}</span>
                                </td>
                                <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                        {renderTaskActionButtons(task, openActionModal)}
                                        {auth.isSuperAdmin && (
                                            <>
                                                <button className="btn btn-ghost btn-sm" title="Edit task" onClick={() => openEditModal(task)} style={{ padding: '6px' }} data-ui-title="copy-e34ad6d77b84">
                                                    <EditIcon />
                                                </button>
                                                <button className="btn btn-ghost btn-sm" title="Delete task" onClick={() => setTaskToDelete(task)} style={{ padding: '6px', color: 'var(--color-danger)' }} data-ui-title="copy-7718258c43c5">
                                                    <DeleteIcon />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={auth.isSuperAdmin ? 7 : 6}>
                                    <div className="empty-state">
                                        <div className="empty-state-icon"><Icon name="clipboard" size={40} /></div>
                                        <div className="empty-state-title" data-ui-copy="copy-9e2e3989ec52">No tasks found</div>
                                        <div className="empty-state-text" data-ui-copy="copy-8f90a62e5ed5">Try adjusting the current phase or date filters.</div>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div className="management-mobile-list task-mobile-list">
                {tasks.data.map(task => <article key={task.id} className="card management-mobile-card">
                    <div className="management-mobile-card-identity"><ClientPrimaryLogo client={task.client} size="sm" /><div className="management-mobile-card-copy">
                        <h2 className="management-mobile-card-title">{task.client?.name}</h2><p className="management-mobile-card-subtitle">{task.work_type?.name} · {getTaskModeLabel(getTaskMode(task))}</p>
                    </div></div>
                    <div className="task-mobile-fields">
                        <div><span className="management-mobile-card-label" data-ui-copy="copy-0c53e8aaec63">Dates</span>{renderTaskDateCell(task, activePhase)}</div>
                        <div><span className="management-mobile-card-label" data-ui-copy="copy-3911314d0171">Status</span>{renderTaskStatusCell(task, activePhase)}</div>
                        {auth.isSuperAdmin && <div><span className="management-mobile-card-label" data-ui-copy="copy-5aa224135223">Employee</span><p>{task.user?.name || '—'}</p></div>}
                    </div>
                    {task.notes && <p className="task-mobile-notes">{task.notes}</p>}
                    <div className="management-action-row">
                        {renderTaskActionButtons(task, openActionModal)}
                        {auth.isSuperAdmin && <>
                            <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(task)}><EditIcon /><span data-ui-copy="copy-654568e7a2ae">Edit</span></button>
                            <button className="btn btn-ghost btn-sm" onClick={() => setTaskToDelete(task)}><DeleteIcon /><span data-ui-copy="copy-e4b97667b7bb">Delete</span></button>
                        </>}
                    </div>
                </article>)}
                {tasks.data.length === 0 && <div className="empty-state"><Icon name="clipboard" size={40} /><h2 className="empty-state-title" data-ui-copy="copy-9e2e3989ec52">No tasks found</h2><p className="empty-state-text" data-ui-copy="copy-8f90a62e5ed5">Try adjusting the current phase or date filters.</p></div>}
            </div>

            {tasks.last_page > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '24px', flexWrap: 'wrap' }}>
                    {Array.from({ length: tasks.last_page }, (_, index) => index + 1).map(page => (
                        <button
                            key={page}
                            className={`btn btn-sm ${tasks.current_page === page ? 'btn-primary' : 'btn-ghost'}`}
                            onClick={() => router.get('/clients-calendar/tasks', { ...filters, page }, { preserveState: true, replace: true })}
                        >
                            {page}
                        </button>
                    ))}
                </div>
            )}

            {showModal && (
                <TaskFormModal
                    authIsSuperAdmin={auth.isSuperAdmin}
                    employees={employees}
                    clients={clients}
                    workTypes={workTypes}
                    form={form}
                    task={taskToEdit}
                    onClose={closeTaskModal}
                    onSubmit={submitTask}
                    onRevert={setConfirmRevert}
                />
            )}

            {showNotesModal && actionTask && actionType && (
                <div className="modal-backdrop" onClick={closeActionModal}>
                    <div className="modal" onClick={event => event.stopPropagation()} style={{ maxWidth: '420px' }}>
                        <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {renderActionTitle(actionType)}
                        </h3>
                        <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginBottom: '20px' }}><span data-ui-copy="copy-7cab97e81d88">You are marking </span><strong>{actionTask.client?.name}</strong><span data-ui-copy="copy-68dbc30b0adc">&apos;s task as </span>{getTaskActionPastTense(actionType)}.
                        </p>
                        <form onSubmit={submitAction}>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-3c24d45374ce">Add a Note (Optional)</label>
                                <textarea
                                    className="form-textarea"
                                    value={actionNotes}
                                    onChange={event => setActionNotes(event.target.value)}
                                    placeholder="Any details about what was done..."
                                    rows={4}
                                    autoFocus data-ui-placeholder="copy-30f9edbcaa5c"
                                />
                            </div>
                            <div className="modal-actions" style={{ marginTop: '24px' }}>
                                <button type="button" className="btn btn-secondary" onClick={closeActionModal} data-ui-copy="copy-295f05fe1c37">Cancel</button>
                                <button type="submit" className="btn btn-primary" style={{
                                    background: getTaskModeColor(actionType),
                                    borderColor: getTaskModeColor(actionType),
                                    color: "var(--ui-color-e08de71387,#fff)",
                                }}>
                                    {getActionConfirmLabel(actionType)}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={taskToDelete !== null}
                title="Delete Task"
                message={`Are you sure you want to delete the task for ${taskToDelete?.client?.name || 'this client'}?`}
                type="danger"
                confirmText="Delete Task"
                onConfirm={deleteTask}
                onCancel={() => setTaskToDelete(null)} data-ui-title="copy-b0bcad5ef235"
            />

            <ConfirmModal
                isOpen={confirmRevert !== null}
                title="Revert Phase"
                message={`Revert the ${confirmRevert?.phase} phase back to pending?`}
                type="warning"
                confirmText="Revert"
                onConfirm={revertTaskPhase}
                onCancel={() => setConfirmRevert(null)} data-ui-title="copy-43851e060eca"
            />
        </AuthenticatedLayout>
    );
}

function TaskFormModal({
    authIsSuperAdmin,
    employees,
    clients,
    workTypes,
    form,
    task,
    onClose,
    onSubmit,
    onRevert,
}: {
    authIsSuperAdmin: boolean;
    employees: User[];
    clients: Client[];
    workTypes: WorkType[];
    form: TaskFormController;
    task: Task | null;
    onClose: () => void;
    onSubmit: (event: React.FormEvent) => void;
    onRevert: (value: { task: Task; phase: TaskActionType } | null) => void;
}) {
    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={event => event.stopPropagation()}>
                <h3 className="modal-title">{task ? <span data-ui-copy="copy-4d1187a0b0db">{"Edit Task"}</span> : <span data-ui-copy="copy-e4017fc182ea">{"New Task"}</span>}</h3>

                <form onSubmit={onSubmit}>
                    <TaskFormFields
                        form={form}
                        clients={clients}
                        workTypes={workTypes}
                        users={employees}
                        showUserSelector={authIsSuperAdmin}
                        showScheduleType={!task}
                    />

                    {task && hasAnyCompletedTaskPhase(task) && (
                        <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--color-border)', display: 'grid', gap: '10px' }}>
                            <div className="form-label" style={{ color: 'var(--color-text-muted)' }} data-ui-copy="copy-b9e06f8fdcc7">Admin Revert Actions</div>

                            {task.prepare_date && task.prepare_status === 'completed' && (
                                <button type="button" className="btn btn-ghost" style={{ color: 'var(--color-danger)' }} onClick={() => { onClose(); onRevert({ task, phase: 'prepare' }); }} data-ui-copy="copy-a768dfa53e25">
                                    Revert Prepare
                                </button>
                            )}

                            {task.scheduled_date && task.status === 'completed' && (
                                <button type="button" className="btn btn-ghost" style={{ color: 'var(--color-danger)' }} onClick={() => { onClose(); onRevert({ task, phase: 'post' }); }} data-ui-copy="copy-b49cba78e3cc">
                                    Revert Post
                                </button>
                            )}

                            {task.production_date && task.production_status === 'completed' && (
                                <button type="button" className="btn btn-ghost" style={{ color: 'var(--color-danger)' }} onClick={() => { onClose(); onRevert({ task, phase: 'production' }); }} data-ui-copy="copy-61fa21da9cc7">
                                    Revert Production
                                </button>
                            )}

                            {task.cgi_date && task.cgi_status === 'completed' && (
                                <button type="button" className="btn btn-ghost" style={{ color: 'var(--color-danger)' }} onClick={() => { onClose(); onRevert({ task, phase: 'cgi' }); }} data-ui-copy="copy-9a4fbd978037">
                                    Revert CGI
                                </button>
                            )}
                        </div>
                    )}

                    <div className="modal-actions" style={{ marginTop: '24px' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose} data-ui-copy="copy-295f05fe1c37">Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={form.processing}>
                            {form.processing ? <span data-ui-copy="copy-5fc7b61cb066">{"Saving..."}</span> : task ? <span data-ui-copy="copy-2065dbe137d8">{"Update Task"}</span> : <span data-ui-copy="copy-5a2fa12b6292">{"Create Task"}</span>}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function renderTaskDateCell(task: Task, activePhase: TaskMode) {
    if (activePhase === 'prepare') {
        return <TaskDateLine icon={<PrepareIcon />} label="Preparing Day" date={task.prepare_date} color="#8B5CF6" />;
    }

    if (activePhase === 'production') {
        return <TaskDateLine icon={<ProductionIcon />} label="Production" date={task.production_date} color="#3B82F6" />;
    }

    if (activePhase === 'cgi') {
        return <TaskDateLine icon={<CgiIcon />} label="CGI Day" date={task.cgi_date} color="#F97316" />;
    }

    if (activePhase === 'both') {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <TaskDateLine icon={<PrepareIcon />} label="Preparing Day" date={task.prepare_date} color="#8B5CF6" />
                <TaskDateLine icon={<PostIcon />} label="Post date" date={task.scheduled_date} color="#10B981" />
            </div>
        );
    }

    return <TaskDateLine icon={<PostIcon />} label="Post date" date={task.scheduled_date} color="#10B981" />;
}

function renderTaskStatusCell(task: Task, activePhase: TaskMode) {
    if (activePhase === 'both') {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <StatusBadge label={`Preparing Day: ${getTaskPhaseStatus(task, 'prepare')}`} status={getTaskPhaseStatus(task, 'prepare')} />
                <StatusBadge label={`Post date: ${getTaskPhaseStatus(task, 'post')}`} status={getTaskPhaseStatus(task, 'post')} />
            </div>
        );
    }

    const status = getTaskModeStatus(task, activePhase);
    return <StatusBadge label={status} status={status} />;
}

function renderTaskActionButtons(task: Task, onAction: (task: Task, type: TaskActionType) => void) {
    const mode = getTaskMode(task);
    const buttons: React.ReactNode[] = [];

    if ((mode === 'prepare' || mode === 'both') && getTaskPhaseStatus(task, 'prepare') === 'pending') {
        buttons.push(
            <button key="prepare" className="btn btn-primary btn-sm" title="Complete Prepare" onClick={() => onAction(task, 'prepare')} style={{ padding: '6px' }} data-ui-title="copy-9de608b0efe2">
                <PrepareIcon />
            </button>
        );
    }

    if ((mode === 'post' || mode === 'both') && getTaskPhaseStatus(task, 'post') === 'pending') {
        buttons.push(
            <button key="post" className="btn btn-success btn-sm" title="Complete Post" onClick={() => onAction(task, 'post')} style={{ padding: '6px' }} data-ui-title="copy-092dd64ba5f1">
                <PostIcon />
            </button>
        );
    }

    if (mode === 'production' && getTaskPhaseStatus(task, 'production') === 'pending') {
        buttons.push(
            <button key="production" className="btn btn-sm" title="Complete Production" onClick={() => onAction(task, 'production')} style={{ padding: '6px', background: '#2563EB', color: "var(--ui-color-e08de71387,#fff)", border: '1px solid #2563EB' }} data-ui-title="copy-c9a87c5ab5a6">
                <ProductionIcon />
            </button>
        );
    }

    if (mode === 'cgi' && getTaskPhaseStatus(task, 'cgi') === 'pending') {
        buttons.push(
            <button key="cgi" className="btn btn-sm" title="Complete CGI" onClick={() => onAction(task, 'cgi')} style={{ padding: '6px', background: '#F97316', color: "var(--ui-color-e08de71387,#fff)", border: '1px solid #F97316' }} data-ui-title="copy-cbc6cd18f6d0">
                <CgiIcon />
            </button>
        );
    }

    return buttons;
}

function TaskDateLine({ icon, label, date, color }: { icon: React.ReactNode; label: string; date?: string | null; color: string }) {
    return (
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
            <span style={{ color }}>{icon}</span>
            <span>{label}: <span style={{ color: 'var(--color-text-primary)' }}>{formatShortDate(date)}</span></span>
        </span>
    );
}

function StatusBadge({ label, status }: { label: string; status: 'pending' | 'completed' }) {
    return <span className={`badge ${status === 'completed' ? 'badge-success' : 'badge-warning'}`}>{label}</span>;
}

function getActionConfirmLabel(actionType: TaskActionType) {
    if (actionType === 'prepare') {
        return 'Confirm Prepare';
    }

    if (actionType === 'production') {
        return 'Confirm Production';
    }

    if (actionType === 'cgi') {
        return 'Confirm CGI';
    }

    return 'Confirm Post';
}

function renderActionTitle(actionType: TaskActionType) {
    if (actionType === 'prepare') {
        return <><PrepareIcon stroke="#C4B5FD" /> Complete Prepare Day</>;
    }

    if (actionType === 'production') {
        return <><ProductionIcon stroke="#60A5FA" /> Complete Production Day</>;
    }

    if (actionType === 'cgi') {
        return <><CgiIcon stroke="#FDBA74" /> Complete CGI Day</>;
    }

    return <><PostIcon stroke="#6EE7B7" /> Complete Post Day</>;
}

function formatShortDate(date?: string | null) {
    if (!date) {
        return '—';
    }

    return new Date(date).toLocaleDateString();
}

function PrepareIcon({ stroke = 'currentColor' }: { stroke?: string }) {
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>;
}

function PostIcon({ stroke = 'currentColor' }: { stroke?: string }) {
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>;
}

function ProductionIcon({ stroke = 'currentColor' }: { stroke?: string }) {
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 7l-7 5 7 5V7z" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" /></svg>;
}

function CgiIcon({ stroke = 'currentColor' }: { stroke?: string }) {
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l8 4.5v11L12 22l-8-4.5v-11L12 2z" /><path d="M12 2v20" /><path d="M4 6.5l8 4.5 8-4.5" /></svg>;
}

function EditIcon() {
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>;
}

function DeleteIcon() {
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>;
}
