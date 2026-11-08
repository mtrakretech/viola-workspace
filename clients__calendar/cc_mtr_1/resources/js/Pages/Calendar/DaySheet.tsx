import { getClientPhaseLogoUrl } from '@/lib/clientLogos';
import Icon from '@/Components/Icon';
import { getTaskPhaseStatus, TaskActionType } from '@/lib/taskMode';
import { Task } from '@/types';
import { useState } from 'react';
import { CalendarPhase, CalendarSettings, formatDateNice, getPhaseColor } from './calendarConfig';

export function DaySheet({
    dateKey,
    settings,
    sections,
    isSuperAdmin,
    canManageTaskPhases,
    showPrivateTaskDetails,
    onClose,
    onCreateTask,
    onAction,
    onEdit,
    onDelete,
    onRevert,
}: {
    dateKey: string;
    settings: CalendarSettings;
    sections: Array<{ phase: CalendarPhase; label: string; tasks: Task[] }>;
    isSuperAdmin: boolean;
    canManageTaskPhases: boolean;
    showPrivateTaskDetails: boolean;
    onClose: () => void;
    onCreateTask: () => void;
    onAction: (task: Task, phase: TaskActionType) => void;
    onEdit: (task: Task) => void;
    onDelete: (task: Task) => void;
    onRevert: (value: { task: Task; phase: TaskActionType } | null) => void;
}) {
    return (
        <div className="calendar-day-sheet-backdrop" onClick={onClose}>
            <div className="calendar-day-sheet" role="dialog" aria-modal="true" aria-labelledby="calendar-day-title" onClick={event => event.stopPropagation()}>
                <div className="calendar-day-sheet-header">
                    <div>
                        <div className="calendar-day-sheet-kicker">Day Overview</div>
                        <h3 id="calendar-day-title" className="calendar-day-sheet-title">{formatDateNice(dateKey)}</h3>
                    </div>

                    <div className="calendar-day-sheet-header-actions">
                        {isSuperAdmin && (
                            <button type="button" className="btn calendar-add-button calendar-add-button-mobile" onClick={onCreateTask}>
                                + {settings.calendar_add_task_text}
                            </button>
                        )}
                        <button type="button" className="calendar-day-sheet-close" onClick={onClose} aria-label="Close day sheet">
                            ×
                        </button>
                    </div>
                </div>

                <div className={`calendar-day-sheet-sections${sections.length === 1 ? ' calendar-day-sheet-sections-single' : ''}`}>
                    {sections.map(section => (
                        <DayPhaseSection
                            key={`${dateKey}-${section.phase}`}
                            section={section}
                            settings={settings}
                            isSuperAdmin={isSuperAdmin}
                            canManageTaskPhases={canManageTaskPhases}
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
    showPrivateTaskDetails: boolean;
    onAction: (task: Task, phase: TaskActionType) => void;
    onEdit: (task: Task) => void;
    onDelete: (task: Task) => void;
    onRevert: (value: { task: Task; phase: TaskActionType } | null) => void;
}) {
    const phaseColor = getPhaseColor(section.phase, settings);

    return (
        <section className="calendar-day-phase-section">
            <div className="calendar-day-phase-header" style={{ borderColor: `${phaseColor}44` }}>
                <div className="calendar-day-phase-title" style={{ color: phaseColor }}>
                    <span className="calendar-day-phase-dot" style={{ background: phaseColor }} />
                    <span>{section.label}</span>
                </div>
                <span className="badge" style={{ background: `${phaseColor}1A`, color: phaseColor, border: `1px solid ${phaseColor}33` }}>
                    {section.tasks.length}
                </span>
            </div>

            {section.tasks.length > 0 ? (
                <div className="calendar-day-phase-list">
                    {section.tasks.map(task => (
                        <DayTaskCard
                            key={`${section.phase}-${task.id}`}
                            task={task}
                            phase={section.phase}
                            settings={settings}
                            isSuperAdmin={isSuperAdmin}
                            canManageTaskPhases={canManageTaskPhases}
                            showPrivateTaskDetails={showPrivateTaskDetails}
                            onAction={onAction}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            onRevert={onRevert}
                        />
                    ))}
                </div>
            ) : (
                <div className="calendar-day-empty-state">No tasks scheduled.</div>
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
    showPrivateTaskDetails: boolean;
    onAction: (task: Task, phase: TaskActionType) => void;
    onEdit: (task: Task) => void;
    onDelete: (task: Task) => void;
    onRevert: (value: { task: Task; phase: TaskActionType } | null) => void;
}) {
    const [expanded, setExpanded] = useState(false);
    const phaseDone = getTaskPhaseStatus(task, phase) === 'completed';
    const accentColor = getPhaseColor(phase, settings);
    const logoUrl = getClientPhaseLogoUrl(task.client, phase);
    const canExpand = showPrivateTaskDetails || isSuperAdmin;

    return (
        <div className="calendar-task-card" style={{ borderColor: `${accentColor}40` }}>
            <button type="button" className="calendar-task-card-top" aria-expanded={canExpand ? expanded : undefined} onClick={() => canExpand && setExpanded(value => !value)}>
                <div className="calendar-task-card-brand">
                    {logoUrl ? (
                        <img src={logoUrl} alt={task.client?.name || 'Client'} className="calendar-task-card-logo" />
                    ) : (
                        <div className="calendar-task-card-placeholder" style={{ color: accentColor }}>
                            {task.client?.name?.charAt(0) || '?'}
                        </div>
                    )}

                    <div className="calendar-task-card-copy">
                        <div className="calendar-task-card-title">{task.client?.name || 'Unknown client'}</div>
                        <div className="calendar-task-card-meta">
                            {task.work_type?.name && (
                                <span className="badge" style={{ background: `${accentColor}18`, color: accentColor, border: `1px solid ${accentColor}30` }}>
                                    {task.work_type.name}
                                </span>
                            )}
                            {task.user?.name && <span>{task.user.name}</span>}
                        </div>
                    </div>
                </div>

                <div className="calendar-task-card-status">
                    <span className="badge" style={{ background: `${accentColor}1A`, color: accentColor, border: `1px solid ${accentColor}30` }}>
                        {phaseDone ? 'Done' : 'Pending'}
                    </span>
                    {canExpand && <span className="calendar-task-card-chevron">{expanded ? '−' : '+'}</span>}
                </div>
            </button>

            {!!task.references?.some(reference => reference.preview_url) && <div className="calendar-reference-previews" aria-label="Image references">{task.references.filter(reference => reference.preview_url).map(reference => <a key={reference.id} href={reference.url} title={reference.name}><img src={reference.preview_url!} alt={reference.name} loading="lazy" /></a>)}</div>}

            <div className="calendar-task-card-actions">
                {canManageTaskPhases && !phaseDone && (
                    <button
                        type="button"
                        className="btn btn-sm calendar-phase-action-button"
                        onClick={() => onAction(task, phase)}
                        style={{ background: accentColor, borderColor: accentColor, color: '#fff' }}
                    >
                        <span aria-hidden="true" className="calendar-action-check">✓</span>
                        {phase === 'prepare' && 'Mark Prepare Done'}
                        {phase === 'post' && 'Mark Post Done'}
                        {phase === 'production' && 'Mark Production Done'}
                        {phase === 'cgi' && 'Mark CGI Done'}
                    </button>
                )}

                {phaseDone && isSuperAdmin && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRevert({ task, phase })}>
                        Revert
                    </button>
                )}
            </div>

            {canExpand && expanded && (
                <div className="calendar-task-card-expand">
                    <div className="calendar-task-card-notes">
                        {task.notes || 'No notes provided for this task.'}
                    </div>
                    {!!task.references?.length && <div className="calendar-task-references"><strong>References</strong>{task.references.map(reference => <a key={reference.id} href={reference.url} target="_blank" rel="noopener noreferrer">{reference.kind === 'file' ? '↓' : '↗'} {reference.name}</a>)}</div>}

                    {isSuperAdmin && (
                        <div className="calendar-task-card-admin">
                            <button type="button" className="btn btn-secondary btn-sm calendar-task-edit" onClick={() => onEdit(task)}><Icon name="edit" size={14} /> Edit</button>
                            <button type="button" className="btn btn-secondary btn-sm calendar-task-delete" onClick={() => onDelete(task)}><Icon name="trash" size={14} /> Delete</button>
                        </div>
                    )}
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
    employees: { id: number; name: string }[];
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
        <div className="calendar-day-sheet-backdrop" onClick={onClose}>
            <div className="calendar-filter-sheet" onClick={event => event.stopPropagation()}>
                <div className="calendar-day-sheet-header">
                    <div>
                        <div className="calendar-day-sheet-kicker">Employee Filter</div>
                        <h3 className="calendar-day-sheet-title">Choose a calendar view</h3>
                    </div>

                    <button type="button" className="calendar-day-sheet-close" onClick={onClose} aria-label="Close filter sheet">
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
                        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                        <button type="button" className="btn calendar-add-button" onClick={() => onApply(draftUserId, draftClientId)}>Apply Filter</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
