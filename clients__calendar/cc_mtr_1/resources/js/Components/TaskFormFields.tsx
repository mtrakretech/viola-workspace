import { workTypeAccent } from '@/lib/workTypeAccent';
import { Palette, Video } from 'lucide-react';
import AvatarSelect from './AvatarSelect';
import type { CSSProperties } from 'react';
import {
    getDateInputValue,
    getTaskMode,
    getTaskModeColor,
    TaskMode,
} from '@/lib/taskMode';
import { Client, Task, User, WorkType } from '@/types';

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

function workTypeInk(color: string): string {
    const hex = color.replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return '#171713';
    const channels = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
        .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    return luminance > 0.179 ? '#000000' : '#ffffff';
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
    fieldPrefix = 'task',
    showNotes = true,
    showWorkType = true,
}: {
    form: TaskFormController;
    clients: Client[];
    workTypes: WorkType[];
    users: Array<{ id: number; name: string; avatar_url?: string | null }>;
    labels?: Partial<TaskFormLabels>;
    modeColors?: Partial<Record<TaskMode, string>>;
    showUserSelector?: boolean;
    showClientSelector?: boolean;
    fieldPrefix?: string;
    showNotes?: boolean;
    showWorkType?: boolean;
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
                    <AvatarSelect label={resolvedLabels.employee} value={form.data.user_id} items={users.map(user => ({ ...user, image: user.avatar_url }))} onChange={value => form.setData('user_id', value)} />
                    {form.errors.user_id && <div className="form-error">{form.errors.user_id}</div>}
                </div>
            )}

            {showClientSelector && <div className="form-group">
                <label className="form-label" data-ui-label={resolvedLabels.client} data-ui-label-key="label-a5f92efb71a5">{resolvedLabels.client}</label>
                <AvatarSelect logo label={resolvedLabels.client} value={form.data.client_id} items={clients.map(client => ({ ...client, image: client.main_logo_url }))} onChange={value => form.setData('client_id', value)} />
                {form.errors.client_id && <div className="form-error">{form.errors.client_id}</div>}
            </div>}

            {showWorkType && <div className="form-group">
                <label className="form-label" data-ui-label={resolvedLabels.workType} data-ui-label-key="label-123f38d41650">{resolvedLabels.workType}</label>
                <div className="task-work-type-grid">
                    {workTypes.map(workType => {
                        const kind = (workType.slug + ' ' + workType.name).toLowerCase();
                        const tint = workTypeAccent(workType.name, workType.color, workType.slug);
                        const active = String(form.data.work_type_id) === String(workType.id);
                        return (
                            <button
                                key={workType.id}
                                type="button"
                                className={`btn task-work-type ${active ? '' : 'btn-secondary'}`}
                                style={{
                                    '--task-work-color': tint,
                                    '--task-work-ink': workTypeInk(tint),
                                    borderColor: tint,
                                    color: active ? workTypeInk(tint) : tint,
                                    background: active ? tint : '#20242a',
                                } as CSSProperties}
                                onClick={() => form.setData('work_type_id', String(workType.id))}
                                aria-pressed={active}
                            >
                                {/design/.test(kind) ? <Palette size={20} /> : /reel|video/.test(kind) ? <Video size={20} /> : null}{workType.name}
                            </button>
                        );
                    })}
                </div>
                {form.errors.work_type_id && <div className="form-error">{form.errors.work_type_id}</div>}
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

            {showNotes && <div className="form-group">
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
            </div>}
        </>
    );
}

