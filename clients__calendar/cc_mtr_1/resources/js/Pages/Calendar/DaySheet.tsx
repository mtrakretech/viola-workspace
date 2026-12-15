import ReminderTimePicker from '@/Components/ReminderTimePicker';
import { workTypeAccent } from '@/lib/workTypeAccent';
import ReminderEmployees from '@/Components/ReminderEmployees';
import { GlassButton } from '../../../../../../src/components/ui/glass-button';
import { createPortal } from 'react-dom';
import { getClientPhaseLogoUrl } from '@/lib/clientLogos';
import Icon from '@/Components/Icon';
import { AlarmClock, CalendarPlus, CalendarDays, UserRoundPen, Building2 } from 'lucide-react';
import { getTaskPhaseStatus, TaskActionType } from '@/lib/taskMode';
import { Task } from '@/types';
import { useEffect, useRef, useState } from 'react';
import { CalendarPhase, CalendarSettings, formatDateNice, getPhaseColor } from './calendarConfig';
import { CalendarReminders, type CalendarReminder } from '@/Components/CalendarReminders';
import CalendarPersonPicker from '@/Components/CalendarPersonPicker';
import { orderTasksForViewer } from '@/lib/taskOrder';
import type { PageProps } from '@/types';
import { router, usePage } from '@inertiajs/react';

const isImageFile = (name: string | null) => /\.(?:png|jpe?g|gif|webp|avif)$/i.test(name || '');

export function DaySheet({
    dateKey,
    settings,
    sections,
    isSuperAdmin,
    canCreateTasks,
    canManageTaskPhases,
    postOnly,
    showPrivateTaskDetails,
    onClose,
    onCreateTask,
    onAction,
    onEdit,
    onDelete,
    onRevert,
    reminders,
    clients,
    employees,
}: {
    dateKey: string;
    settings: CalendarSettings;
    sections: Array<{ phase: CalendarPhase; label: string; tasks: Task[] }>;
    isSuperAdmin: boolean;
    canCreateTasks: boolean;
    canManageTaskPhases: boolean;
    postOnly: boolean;
    showPrivateTaskDetails: boolean;
    onClose: () => void;
    onCreateTask: () => void;
    onAction: (task: Task, phase: TaskActionType) => void;
    onEdit: (task: Task) => void;
    onDelete: (task: Task) => void;
    onRevert: (value: { task: Task; phase: TaskActionType } | null) => void;
    reminders: CalendarReminder[];
    clients: { id: number; name: string; main_logo_url?: string | null }[];
    employees: { id: number; name: string; avatar_url?: string }[];
}) {
    const dialogRef = useRef<HTMLDivElement>(null);
    const reminderViewportRef = useRef<HTMLDivElement>(null);
    const clientAccount = usePage<PageProps>().props.auth.isClient;
    const [addingReminder, setAddingReminder] = useState(false);
    const [reminderClient, setReminderClient] = useState(clients.length === 1 ? String(clients[0].id) : '');
    const [reminderUsers, setReminderUsers] = useState<string[]>(employees.length === 1 ? [String(employees[0].id)] : []);
    const [customSubject, setCustomSubject] = useState(false);
    const [subjectName, setSubjectName] = useState('');
    const [reminderNote, setReminderNote] = useState('');
    const [reminderDate, setReminderDate] = useState(dateKey);
    const [reminderTime, setReminderTime] = useState('');
    const [reminderError, setReminderError] = useState('');
    const [savingReminder, setSavingReminder] = useState(false);
    useEffect(() => {
        if (!addingReminder) return;
        // A nested iframe does not receive Safari's keyboard visualViewport resize.
        // Intersect the parent visual viewport with this frame in frame coordinates.
        let host: Window = window;
        let frame: Element | null = null;
        try {
            if (window.parent !== window && window.parent.location.origin === window.location.origin) {
                host = window.parent;
                frame = window.frameElement;
            }
        } catch { /* Standalone/cross-origin use keeps its own viewport. */ }
        const viewport = host.visualViewport;
        const resize = () => {
            const frameTop = frame?.getBoundingClientRect().top ?? 0;
            const top = Math.max(0, (viewport?.offsetTop ?? 0) - frameTop);
            const bottom = Math.min(window.innerHeight, (viewport?.offsetTop ?? 0) + (viewport?.height ?? host.innerHeight) - frameTop);
            const height = Math.max(0, bottom - top);
            const backdrop = reminderViewportRef.current;
            backdrop?.style.setProperty('--reminder-visible-height', height + 'px');
            backdrop?.style.setProperty('--reminder-visible-top', top + 'px');
            backdrop?.classList.toggle('reminder-compact-viewport', height < 580);
        };
        resize();
        viewport?.addEventListener('resize', resize);
        viewport?.addEventListener('scroll', resize);
        host.addEventListener('resize', resize);
        host.addEventListener('scroll', resize, true);
        return () => {
            viewport?.removeEventListener('resize', resize);
            viewport?.removeEventListener('scroll', resize);
            host.removeEventListener('resize', resize);
            host.removeEventListener('scroll', resize, true);
        };
    }, [addingReminder]);
    useEffect(() => {
        window.parent.postMessage({type:'viola:day-sheet',open:true}, window.location.origin);
        const previous = document.activeElement as HTMLElement | null;
        dialogRef.current?.querySelector<HTMLButtonElement>('.calendar-day-sheet-close')?.focus();
        return () => { window.parent.postMessage({type:'viola:day-sheet',open:false}, window.location.origin); previous?.focus(); };
    }, []);
    return (
        <div className="calendar-day-sheet-backdrop" style={{ alignItems: "center", paddingBlock: "max(16px, env(safe-area-inset-top), env(safe-area-inset-bottom))" }} onClick={onClose}>
            <div ref={dialogRef} className="calendar-day-sheet glass-surface RESTYLE2026" role="dialog" aria-modal="true" aria-labelledby="calendar-day-title" onClick={event => event.stopPropagation()} onKeyDown={event => {
                if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
                if (event.key !== 'Tab') return;
                const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')).filter(element => element.getClientRects().length);
                const first = controls[0], last = controls[controls.length - 1];
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
            }}>
                <div className="calendar-day-sheet-header">
                    <div>
                        <div className="calendar-day-sheet-kicker" data-ui-copy="copy-d6eb9db855b7">Day Overview</div>
                        <h3 id="calendar-day-title" className="calendar-day-sheet-title" title={formatDateNice(dateKey)}>{formatDateNice(dateKey)}</h3>
                    </div>

                    <div className="calendar-day-sheet-header-actions">
                        {!clientAccount && <button type="button" className="btn calendar-add-button calendar-add-button-mobile day-action-icon" aria-label="Extra Task" title="Extra Task" onClick={() => window.parent.postMessage({type:'viola:extra-task',date:dateKey},window.location.origin)}><CalendarPlus size={19} aria-hidden="true" /></button>}
                        {!clientAccount && <button type="button" className="btn calendar-add-button calendar-add-button-mobile reminder-add-button day-action-icon" aria-label="Add Reminder" title="Add Reminder" aria-expanded={addingReminder} onClick={() => setAddingReminder(!addingReminder)}><AlarmClock size={15} aria-hidden="true" /></button>}
                        <button type="button" className="calendar-day-sheet-close" onClick={onClose} aria-label="Close day sheet" data-ui-copy="copy-75f13c390b7b" data-ui-aria-label="copy-5dbb40c2e99c">
                            ×
                        </button>
                    </div>
                </div>

                <div className={`calendar-day-sheet-sections${sections.length === 1 ? ' calendar-day-sheet-sections-single' : ''}`}>
                    {addingReminder && createPortal(<div ref={reminderViewportRef} className="calendar-reminder-sheet-backdrop" onClick={() => setAddingReminder(false)}><form role="dialog" aria-modal="true" aria-label="Add reminder" onClick={event => event.stopPropagation()} className="calendar-reminder-form calendar-action-sheet attendance-panel glass-surface RESTYLE2026" onSubmit={event => {
                        event.preventDefault();
                        setReminderError(''); setSavingReminder(true);
                        router.post('/clients-calendar/calendar/reminders', { client_id: customSubject ? null : reminderClient, subject_name: customSubject ? subjectName : null, ...(canCreateTasks ? { user_ids: reminderUsers } : {}), note: reminderNote, date: reminderDate, time: reminderTime }, {
                            preserveScroll: true,
                            onSuccess: () => { setAddingReminder(false); setReminderNote(''); setReminderTime(''); },
                            onError: errors => setReminderError(Object.values(errors)[0] || 'Could not save reminder.'),
                            onFinish: () => setSavingReminder(false),
                        });
                    }}>
                        <div className="calendar-action-heading"><strong>Add Reminder</strong><GlassButton size="icon" aria-label="Close reminder" onClick={() => setAddingReminder(false)}>×</GlassButton></div>
                        <div className="reminder-form-fields"><div className="reminder-subject-row">
                            {customSubject ? <label>Person or place name<input required maxLength={200} value={subjectName} onChange={event => setSubjectName(event.target.value)} placeholder="Type a name or place" /></label> : <CalendarPersonPicker label="Client" value={reminderClient} onChange={setReminderClient} options={[{ id: '', name: 'Select client' }, ...clients.map(c => ({ id: String(c.id), name: c.name, image: c.main_logo_url }))]} />}
                            <button type="button" className="reminder-subject-toggle" aria-pressed={customSubject} aria-label={customSubject ? 'Choose a client' : 'Other person or place'} title={customSubject ? 'Choose a client' : 'Other person or place'} onClick={() => setCustomSubject(!customSubject)}>{customSubject ? <Building2 size={20} /> : <UserRoundPen size={20} />}</button>
                        </div>
                        <div className="reminder-employee-date-row">
                            {canCreateTasks && <div className="reminder-assignees-field"><span className="reminder-field-label">Employees</span><ReminderEmployees value={reminderUsers} onChange={setReminderUsers} employees={employees} /></div>}
                            <label>Date<span className="reminder-date-control"><span className="reminder-date-value">{reminderDate ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(reminderDate + 'T12:00:00')) : 'Select date'}</span><CalendarDays size={18} aria-hidden="true" /><input aria-label="Reminder date" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} type="date" required value={reminderDate} onChange={event => setReminderDate(event.target.value)} /></span></label>
                        </div>
                        <label>Note<input required maxLength={1000} value={reminderNote} onChange={event => setReminderNote(event.target.value)} placeholder="" /></label>
                        <label>Time<ReminderTimePicker value={reminderTime} onChange={setReminderTime} /></label>

                        {reminderError && <p role="alert">{reminderError}</p>}</div>
                        <GlassButton type="submit" className="attendance-panel-submit" disabled={savingReminder}>{savingReminder ? 'Saving…' : 'Schedule Reminder'}</GlassButton>
                    </form></div>, document.body)}
                    <CalendarReminders reminders={reminders} canDelete />
                    {sections.map(section => (
                        <DayPhaseSection
                            key={`${dateKey}-${section.phase}`}
                            section={section}
                            settings={settings}
                            isSuperAdmin={isSuperAdmin}
                            canManageTaskPhases={canManageTaskPhases}
                            postOnly={postOnly}
                            showPrivateTaskDetails={showPrivateTaskDetails}
                            onAction={onAction}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            onRevert={onRevert}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

function DayPhaseSection({
    section,
    settings,
    isSuperAdmin,
    canManageTaskPhases,
    postOnly,
    showPrivateTaskDetails,
    onAction,
    onEdit,
    onDelete,
    onRevert,
}: {
    section: { phase: CalendarPhase; label: string; tasks: Task[] };
    settings: CalendarSettings;
    isSuperAdmin: boolean;
    canManageTaskPhases: boolean;
    postOnly: boolean;
    showPrivateTaskDetails: boolean;
    onAction: (task: Task, phase: TaskActionType) => void;
    onEdit: (task: Task) => void;
    onDelete: (task: Task) => void;
    onRevert: (value: { task: Task; phase: TaskActionType } | null) => void;
}) {
    const { auth } = usePage<PageProps>().props;
    const phaseColor = getPhaseColor(section.phase, settings);

    return (
        <section className="calendar-day-phase-section">
            <div className="calendar-day-phase-header" style={{ borderColor: `${phaseColor}44` }}>
                <div className="calendar-day-phase-title" style={{ color: phaseColor }}>
                    <span className="calendar-day-phase-dot" style={{ background: phaseColor }} />
                    <span>{section.phase === 'post' ? 'Tasks Day' : section.label}</span>
                </div>
                <span className="badge" style={{ background: `${phaseColor}1A`, color: phaseColor, border: `1px solid ${phaseColor}30` }}>
                    {section.tasks.length}
                </span>
            </div>

            {section.tasks.length > 0 ? (
                <div className="calendar-day-phase-list">
                    {(showPrivateTaskDetails ? orderTasksForViewer(section.tasks, auth.user) : section.tasks).map(task => (
                        <DayTaskCard
                            key={`${section.phase}-${task.id}`}
                            task={task}
                            phase={section.phase}
                            settings={settings}
                            isSuperAdmin={isSuperAdmin}
                            canManageTaskPhases={canManageTaskPhases}
                            postOnly={postOnly}
                            showPrivateTaskDetails={showPrivateTaskDetails}
                            onAction={onAction}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            onRevert={onRevert}
                        />
                    ))}
                </div>
            ) : (
                <div className="calendar-day-empty-state" data-ui-copy="copy-1f51d7f8320d">No tasks scheduled.</div>
            )}
        </section>
    );
}

function DayTaskCard({
    task,
    phase,
    settings,
    isSuperAdmin,
    canManageTaskPhases,
    postOnly,
    showPrivateTaskDetails,
    onAction,
    onEdit,
    onDelete,
    onRevert,
}: {
    task: Task;
    phase: CalendarPhase;
    settings: CalendarSettings;
    isSuperAdmin: boolean;
    canManageTaskPhases: boolean;
    postOnly: boolean;
    showPrivateTaskDetails: boolean;
    onAction: (task: Task, phase: TaskActionType) => void;
    onEdit: (task: Task) => void;
    onDelete: (task: Task) => void;
    onRevert: (value: { task: Task; phase: TaskActionType } | null) => void;
}) {
    const [expanded, setExpanded] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [showEdit, setShowEdit] = useState(false);
    const phaseDone = getTaskPhaseStatus(task, phase) === 'completed';
    const accentColor = getPhaseColor(phase, settings);
    const workTypeName = task.work_type?.name?.trim().toLowerCase();
    const badgeColor = workTypeAccent(task.work_type?.name || '', accentColor, task.work_type?.slug);
    const logoUrl = getClientPhaseLogoUrl(task.client, phase);
    const canManage = !!task.can_edit;
    const isDesign = workTypeName === "design";
    const canExpand = !phaseDone && (showPrivateTaskDetails || isSuperAdmin);

    return (
        <div className={"calendar-task-card" + (phaseDone ? " calendar-task-card-completed" : "") + (task.published_at ? " calendar-task-card-published" : "")} aria-disabled={phaseDone && !canManage && !isDesign || undefined} style={{ borderColor: `${accentColor}40` }}>
            <button type="button" className="calendar-task-card-top" disabled={phaseDone && !canManage} aria-label={canManage ? "Show edit option for " + (task.client?.name || "client") : undefined} aria-expanded={canManage ? showEdit : canExpand ? expanded : undefined} onClick={() => { if (canManage) setShowEdit(value => !value); else if (canExpand) setExpanded(value => !value); }}>
                <div className="calendar-task-card-brand">
                    {logoUrl ? (
                        <img src={logoUrl} alt={task.client?.name || 'Client'} className="calendar-task-card-logo" />
                    ) : (
                        <div className="calendar-task-card-placeholder" style={{ color: accentColor }}>
                            {task.client?.name?.charAt(0) || '?'}
                        </div>
                    )}

                    <div className="calendar-task-card-copy">
                        <div className="calendar-task-card-title">{task.client?.name || <span data-ui-copy="copy-6db82912f08f">{"Unknown client"}</span>}</div>
                        <div className="calendar-task-card-meta">
                            {task.work_type?.name && (
                                <span className="badge" style={{ background: `${badgeColor}18`, color: badgeColor, border: `1px solid ${badgeColor}30` }}>
                                    {task.work_type.name}
                                </span>
                            )}
                            <span className="task-assignee-group">{(task.assignees?.length ? task.assignees : task.user ? [task.user] : []).map(member => <span key={member.id} className="calendar-task-employee" title={member.name}><img src={member.avatar_url || '/clients-calendar/images/user-placeholder.svg'} alt={member.name}/>{(!task.assignees || task.assignees.length < 2) && <span>{member.name}</span>}</span>)}</span>
                        </div>
                    </div>
                </div>

            </button>

            {!phaseDone && !!task.references?.some(reference => reference.preview_url) && <div className="calendar-reference-previews" aria-label="Image references" data-ui-aria-label="copy-ff8a644dbe70">{task.references.filter(reference => reference.preview_url).map(reference => <a key={reference.id} href={reference.url} title={reference.name}><img src={reference.preview_url!} alt={reference.name} loading="lazy" /></a>)}</div>}

            <div className="calendar-task-card-actions" data-completed={phaseDone}>
                {canManage && showEdit && <button type="button" className="task-revealed-edit" aria-label="Edit task dates and notes" title="Edit task" onClick={() => onEdit(task)}><Icon name="edit" size={15} /></button>}
                {isDesign && (canManage || (task.can_complete_phases?.includes('post') ?? false)) && <button type="button" className="task-publish-action" disabled={publishing} aria-busy={publishing} aria-label={task.published_at ? 'Mark as not published' : 'Mark published on social media'} aria-pressed={!!task.published_at} title={task.published_at ? 'Published on social media' : 'Mark published on social media'} onClick={() => { setPublishing(true); router.put('/clients-calendar/tasks/' + task.id + '/published', { published: !task.published_at }, { preserveScroll: true, onFinish: () => setPublishing(false) }); }}><Icon name={task.published_at ? 'check' : 'send'} size={17} /></button>}
                {canManageTaskPhases && (task.can_complete_phases?.includes(phase) ?? isSuperAdmin) && !phaseDone && (
                    <button
                        type="button"
                        className="btn btn-sm calendar-phase-action-button" aria-label={"Mark " + phase + " done"} title={"Mark " + phase + " done"}
                        onClick={() => onAction(task, phase)}
                        style={{ background: accentColor, borderColor: accentColor, color: "var(--ui-color-e08de71387,#fff)" }}
                    >
                        <span aria-hidden="true" className="calendar-action-check" data-ui-copy="copy-6b620a886a12">✓</span>
                    </button>
                )}


            </div>

            {canExpand && expanded && (
                <div className="calendar-task-card-expand">
                    {task.notes && <div className="calendar-task-card-notes">{task.notes}</div>}
                    {!!task.references?.length && <div className="calendar-task-references"><strong data-ui-copy="copy-eab583cc9262">References</strong>{task.references.map(reference => <a key={reference.id} href={reference.url} target="_blank" rel="noopener noreferrer">{reference.kind === 'file' ? '↓' : '↗'} {reference.name}</a>)}</div>}
                    {!!(task as Task & { space_nodes?: { id: number; kind: string; content: string | null; file_name: string | null; url: string | null; assets?: { id: number; kind: string; name: string; url: string }[] }[] }).space_nodes?.length && <div className="calendar-task-references"><strong>Space ideas</strong>{(task as Task & { space_nodes: { id: number; kind: string; content: string | null; file_name: string | null; url: string | null; assets?: { id: number; kind: string; name: string; url: string }[] }[] }).space_nodes.map(node => <div key={node.id}>{node.kind === 'text' ? <p style={{ whiteSpace: 'pre-wrap' }}>{node.content}</p> : <>{node.url && (node.kind === 'file' && isImageFile(node.file_name) ? <a className="calendar-space-image" href={node.url} target="_blank" rel="noopener noreferrer" aria-label="Open uploaded image"><img src={node.url} alt="Uploaded reference" loading="lazy" /></a> : <a href={node.url} target="_blank" rel="noopener noreferrer">↗ {node.file_name || node.content}</a>)}{node.assets?.map(asset => asset.kind === 'file' && isImageFile(asset.name) ? <a key={asset.id} className="calendar-space-image" href={asset.url} target="_blank" rel="noopener noreferrer" aria-label="Open uploaded image"><img src={asset.url} alt="Uploaded reference" loading="lazy" /></a> : <a key={asset.id} href={asset.url} target="_blank" rel="noopener noreferrer">↗ {asset.name}</a>)}{node.kind === 'reference' && node.content && <a href={node.content} target="_blank" rel="noopener noreferrer">↗ {node.content}</a>}</>}</div>)}</div>}


                </div>
            )}
        </div>
    );
}

export function MobileFilterSheet({
    employees,
    clientPreviewClients,
    filterUserId,
    filterClientId,
    employeeLabel,
    clientLabel,
    onApply,
    onClose,
}: {
    employees: { id: number; name: string; avatar_url?: string }[];
    clientPreviewClients: { id: number; name: string }[];
    filterUserId: string;
    filterClientId: string;
    employeeLabel: string;
    clientLabel: string;
    onApply: (userId: string, clientId: string) => void;
    onClose: () => void;
}) {
    const [draftUserId, setDraftUserId] = useState(filterUserId);
    const [draftClientId, setDraftClientId] = useState(filterClientId);

    return (
        <div className="calendar-day-sheet-backdrop" style={{ alignItems: "center", paddingBlock: "max(16px, env(safe-area-inset-top), env(safe-area-inset-bottom))" }} onClick={onClose}>
            <div className="calendar-filter-sheet" onClick={event => event.stopPropagation()}>
                <div className="calendar-day-sheet-header">
                    <div>
                        <div className="calendar-day-sheet-kicker" data-ui-copy="copy-deffeb71c0a4">Employee Filter</div>
                        <h3 className="calendar-day-sheet-title" data-ui-copy="copy-ea4820797e90">Choose a calendar view</h3>
                    </div>

                    <button type="button" className="calendar-day-sheet-close" onClick={onClose} aria-label="Close filter sheet" data-ui-copy="copy-75f13c390b7b" data-ui-aria-label="copy-2401b7474566">
                        ×
                    </button>
                </div>

                <div style={{ display: 'grid', gap: '16px' }}>
                    {clientPreviewClients.length > 0 && (
                        <select
                            className="form-select calendar-filter-select"
                            value={draftClientId}
                            onChange={event => {
                                const nextClientId = event.target.value;
                                setDraftClientId(nextClientId);
                                if (nextClientId) {
                                    setDraftUserId('');
                                }
                            }}
                        >
                            <option value="">{clientLabel}</option>
                            {clientPreviewClients.map(client => (
                                <option key={client.id} value={client.id}>{client.name}</option>
                            ))}
                        </select>
                    )}

                    {employees.length > 0 && (
                        <select
                            className="form-select calendar-filter-select"
                            value={draftUserId}
                            onChange={event => {
                                const nextUserId = event.target.value;
                                setDraftUserId(nextUserId);
                                if (nextUserId) {
                                    setDraftClientId('');
                                }
                            }}
                        >
                            <option value="">{employeeLabel}</option>
                            {employees.map(employee => (
                                <option key={employee.id} value={employee.id}>{employee.name}</option>
                            ))}
                        </select>
                    )}

                    <div style={{ display: 'flex', gap: '12px' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose} data-ui-copy="copy-119c8997f5a3">Cancel</button>
                        <button type="button" className="btn calendar-add-button" onClick={() => onApply(draftUserId, draftClientId)} data-ui-copy="copy-621ee73cd079">Apply Filter</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
