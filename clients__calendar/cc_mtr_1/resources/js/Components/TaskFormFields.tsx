import {
    getDateInputValue,
    getTaskMode,
    getTaskModeColor,
    TASK_MODE_OPTIONS,
    TaskMode,
} from '@/lib/taskMode';
import { Client, Task, User, WorkType } from '@/types';
import { CSSProperties } from 'react';
import Icon from '@/Components/Icon';

export type TaskFormData = {
    user_id: string;
    client_id: string;
    work_type_id: string;
    task_mode: TaskMode;
    prepare_date: string;
    scheduled_date: string;
    production_date: string;
    cgi_date: string;
    notes: string;
};

export type TaskFormController = {
    data: TaskFormData;
    setData: <K extends keyof TaskFormData>(key: K, value: TaskFormData[K]) => void;
    errors: Partial<Record<keyof TaskFormData, string>>;
    processing?: boolean;
};

export type TaskFormLabels = {
    employee: string;
    employeePlaceholder: string;
    client: string;
    clientPlaceholder: string;
    workType: string;
    scheduleType: string;
    prepareDay: string;
    postDay: string;
    productionDay: string;
    cgiDay: string;
    notes: string;
};

export const DEFAULT_TASK_FORM_LABELS: TaskFormLabels = {
    employee: 'Employee',
    employeePlaceholder: 'Select employee',
    client: 'Client',
    clientPlaceholder: 'Select client',
    workType: 'Work Type',
    scheduleType: 'Schedule Type',
    prepareDay: 'Preparing Day',
    postDay: 'Post date',
    productionDay: 'Production Day',
    cgiDay: 'CGI Day',
    notes: 'Notes',
};

export function createEmptyTaskForm(taskMode: TaskMode = 'post', defaultDate = ''): TaskFormData {
    return {
        user_id: '',
        client_id: '',
        work_type_id: '',
        task_mode: taskMode,
        prepare_date: defaultDate,
        scheduled_date: defaultDate,
        production_date: defaultDate,
        cgi_date: defaultDate,
        notes: '',
    };
}

export function buildTaskFormData(task: Task | null, defaultDate = ''): TaskFormData {
    if (!task) {
        return createEmptyTaskForm('post', defaultDate);
    }

    return {
        user_id: String(task.user_id),
        client_id: String(task.client_id),
        work_type_id: String(task.work_type_id),
        task_mode: getTaskMode(task),
        prepare_date: getDateInputValue(task.prepare_date),
        scheduled_date: getDateInputValue(task.scheduled_date),
        production_date: getDateInputValue(task.production_date),
        cgi_date: getDateInputValue(task.cgi_date),
        notes: task.notes || '',
    };
}

export default function TaskFormFields({
    form,
    clients,
    workTypes,
    users,
    labels,
    modeColors,
    showUserSelector = true,
    showClientSelector = true,
    showScheduleType = true,
    fieldPrefix = 'task',
}: {
    form: TaskFormController;
    clients: Client[];
    workTypes: WorkType[];
    users: Array<Pick<User, 'id' | 'name'>> | Array<{ id: number; name: string }>;
    labels?: Partial<TaskFormLabels>;
    modeColors?: Partial<Record<TaskMode, string>>;
    showUserSelector?: boolean;
    showClientSelector?: boolean;
    showScheduleType?: boolean;
    fieldPrefix?: string;
}) {
    const resolvedLabels = { ...DEFAULT_TASK_FORM_LABELS, ...labels };
    const resolvedModeColors: Record<TaskMode, string> = {
        post: modeColors?.post ?? getTaskModeColor('post'),
        prepare: modeColors?.prepare ?? getTaskModeColor('prepare'),
        both: modeColors?.both ?? getTaskModeColor('both'),
        production: modeColors?.production ?? getTaskModeColor('production'),
        cgi: modeColors?.cgi ?? getTaskModeColor('cgi'),
    };

    return (
        <>
            {showUserSelector && (
                <div className="form-group">
                    <label className="form-label" data-ui-label={resolvedLabels.employee} data-ui-label-key="label-31cff8c38b5f">{resolvedLabels.employee}</label>
                    <select
                        className="form-select"
                        value={form.data.user_id}
                        onChange={event => form.setData('user_id', event.target.value)}
                        required
                    >
                        <option value="" data-ui-label={resolvedLabels.employeePlaceholder} data-ui-label-key="label-8ced6651511c">{resolvedLabels.employeePlaceholder}</option>
                        {users.map(user => (
                            <option key={user.id} value={user.id}>{user.name}</option>
                        ))}
                    </select>
                    {form.errors.user_id && <div className="form-error">{form.errors.user_id}</div>}
                </div>
            )}

            {showClientSelector && <div className="form-group">
                <label className="form-label" data-ui-label={resolvedLabels.client} data-ui-label-key="label-a5f92efb71a5">{resolvedLabels.client}</label>
                <select
                    className="form-select"
                    value={form.data.client_id}
                    onChange={event => form.setData('client_id', event.target.value)}
                    required
                >
                    <option value="" data-ui-label={resolvedLabels.clientPlaceholder} data-ui-label-key="label-776a62fe8022">{resolvedLabels.clientPlaceholder}</option>
                    {clients.map(client => (
                        <option key={client.id} value={client.id}>{client.name}</option>
                    ))}
                </select>
                {form.errors.client_id && <div className="form-error">{form.errors.client_id}</div>}
            </div>}

            <div className="form-group">
                <label className="form-label" data-ui-label={resolvedLabels.workType} data-ui-label-key="label-123f38d41650">{resolvedLabels.workType}</label>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    {workTypes.map(workType => {
                        const active = String(form.data.work_type_id) === String(workType.id);
                        return (
                            <button
                                key={workType.id}
                                type="button"
                                className={`btn ${active ? '' : 'btn-secondary'}`}
                                style={{
                                    borderColor: workType.color,
                                    color: active ? 'var(--ui-color-e08de71387, #fff)' : workType.color,
                                    background: active ? workType.color : 'transparent',
                                }}
                                onClick={() => form.setData('work_type_id', String(workType.id))}
                                aria-pressed={active}
                            >
                                {workType.name}
                            </button>
                        );
                    })}
                </div>
                {form.errors.work_type_id && <div className="form-error">{form.errors.work_type_id}</div>}
            </div>

            {showScheduleType && <div className="form-group">
                <label className="form-label" data-ui-label={resolvedLabels.scheduleType} data-ui-label-key="label-a67e4fe22a43">{resolvedLabels.scheduleType}</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                    {TASK_MODE_OPTIONS.map(option => {
                        const active = form.data.task_mode === option.mode;
                        return (
                            <button key={option.mode} type="button" aria-label={`${fieldPrefix}: ${option.label}`} aria-pressed={active}
                                onClick={() => form.setData('task_mode', option.mode)} style={getModeCardStyle(active, resolvedModeColors[option.mode])}>
                                <div style={{ fontWeight: 700, color: active ? 'var(--ui-color-e08de71387, #fff)' : 'var(--color-text-primary)' }}>
                                    <Icon name={option.icon} /> {option.label}
                                </div>
                            </button>
                        );
                    })}
                </div>
                {form.errors.task_mode && <div className="form-error">{form.errors.task_mode}</div>}
            </div>}

            <div className="task-date-fields" style={{ display: 'grid', gridTemplateColumns: form.data.task_mode === 'both' ? '1fr 1fr' : '1fr', gap: '12px' }}>
                {(form.data.task_mode === 'prepare' || form.data.task_mode === 'both') && (
                    <div className="form-group">
                        <label className="form-label" style={{ color: resolvedModeColors.prepare }} data-ui-label={resolvedLabels.prepareDay} data-ui-label-key="label-d9b08d360907">{resolvedLabels.prepareDay}</label>
                        <input
                            type="date"
                            aria-label={`${fieldPrefix}: ${resolvedLabels.prepareDay}`}
                            className="form-input"
                            value={form.data.prepare_date}
                            onChange={event => form.setData('prepare_date', event.target.value)}
                            required
                        />
                        {form.errors.prepare_date && <div className="form-error">{form.errors.prepare_date}</div>}
                    </div>
                )}

                {(form.data.task_mode === 'post' || form.data.task_mode === 'both') && (
                    <div className="form-group">
                        <label className="form-label" style={{ color: resolvedModeColors.post }} data-ui-label={resolvedLabels.postDay} data-ui-label-key="label-3f308fcdfe22">{resolvedLabels.postDay}</label>
                        <input
                            type="date"
                            aria-label={`${fieldPrefix}: ${resolvedLabels.postDay}`}
                            className="form-input"
                            value={form.data.scheduled_date}
                            onChange={event => form.setData('scheduled_date', event.target.value)}
                            required
                        />
                        {form.errors.scheduled_date && <div className="form-error">{form.errors.scheduled_date}</div>}
                    </div>
                )}

                {form.data.task_mode === 'production' && (
                    <div className="form-group">
                        <label className="form-label" style={{ color: resolvedModeColors.production }} data-ui-label={resolvedLabels.productionDay} data-ui-label-key="label-ec1c38abe470">{resolvedLabels.productionDay}</label>
                        <input
                            type="date"
                            aria-label={`${fieldPrefix}: ${resolvedLabels.productionDay}`}
                            className="form-input"
                            value={form.data.production_date}
                            onChange={event => form.setData('production_date', event.target.value)}
                            required
                        />
                        {form.errors.production_date && <div className="form-error">{form.errors.production_date}</div>}
                    </div>
                )}

                {form.data.task_mode === 'cgi' && (
                    <div className="form-group">
                        <label className="form-label" style={{ color: resolvedModeColors.cgi }} data-ui-label={resolvedLabels.cgiDay} data-ui-label-key="label-9fead97a0236">{resolvedLabels.cgiDay}</label>
                        <input
                            type="date"
                            aria-label={`${fieldPrefix}: ${resolvedLabels.cgiDay}`}
                            className="form-input"
                            value={form.data.cgi_date}
                            onChange={event => form.setData('cgi_date', event.target.value)}
                            required
                        />
                        {form.errors.cgi_date && <div className="form-error">{form.errors.cgi_date}</div>}
                    </div>
                )}
            </div>

            <div className="form-group">
                <label className="form-label" data-ui-label={resolvedLabels.notes} data-ui-label-key="label-dab41856aa12">{resolvedLabels.notes}</label>
                <textarea
                    className="form-textarea"
                    value={form.data.notes}
                    onChange={event => form.setData('notes', event.target.value)}
                    rows={4}
                    maxLength={1000}
                    aria-label={`${fieldPrefix}: ${resolvedLabels.notes}`}
                />
                {form.errors.notes && <div className="form-error">{form.errors.notes}</div>}
            </div>
        </>
    );
}

function getModeCardStyle(active: boolean, color: string): CSSProperties {
    return {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px 16px',
        borderRadius: '10px',
        cursor: 'pointer',
        border: `2px solid ${active ? color : 'var(--color-border)'}`,
        background: active ? color : 'transparent',
        transition: 'all 0.2s ease',
        minHeight: '54px',
    };
}
