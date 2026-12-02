import { monthlyTaskDates } from './monthlyTaskDates';
import Icon from '@/Components/Icon';
import AvatarSelect from '@/Components/AvatarSelect';
import TaskFormFields, { createEmptyTaskForm, type TaskFormData } from '@/Components/TaskFormFields';
import { type Client, type WorkType, type PageProps } from '@/types';
import { useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { type CalendarSettings } from './calendarConfig';

type BatchRow = TaskFormData & { files: File[]; links: string[]; repeat_weekdays?: number[] };
const emptyRow = (date: string): BatchRow => ({ ...createEmptyTaskForm('post', date), files: [], links: [''] });

export default function BatchTaskForm({ clients, workTypes, users, defaultDate, settings, onClose }: {
    clients: Client[];
    workTypes: WorkType[];
    users: { id: number; name: string; avatar_url?: string | null }[];
    defaultDate: string;
    settings: CalendarSettings;
    onClose: () => void;
}) {
    useEffect(() => {
        window.parent.postMessage({type:'viola:task-editor',open:true},window.location.origin);
        return () => window.parent.postMessage({type:'viola:task-editor',open:false},window.location.origin);
    }, []);
    const { assignmentRoles = [] } = usePage<PageProps & { assignmentRoles: { id: number; name: string }[] }>().props;
    const form = useForm({ role_id: '', user_id: '', client_id: '', tasks: [emptyRow(defaultDate)] });
    const plannedTaskCount = form.data.tasks.reduce((total, row) => total + (row.repeat_weekdays?.length ? monthlyTaskDates(defaultDate, row.repeat_weekdays).length : 1), 0);
    const errors = form.errors as Record<string, string>;
    const [referenceError, setReferenceError] = useState('');
    const modalRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !form.processing) onClose();
            if (event.key === 'Tab') {
                const controls = [...(modalRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled), summary') ?? [])].filter(control => control.getClientRects().length > 0);
                const first = controls[0];
                const last = controls[controls.length - 1];
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
                if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
            }
        };
        document.addEventListener('keydown', handleKey);
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', handleKey);
            document.body.style.overflow = previous;
        };
    }, [form.processing, onClose]);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!form.data.client_id || (!form.data.user_id && !form.data.role_id)) { setReferenceError('Select a client and an employee or role.'); return; }
        const expanded = form.data.tasks.flatMap(row => {
            const { repeat_weekdays, ...task } = row;
            const dates = repeat_weekdays?.length ? monthlyTaskDates(defaultDate, repeat_weekdays) : [row.scheduled_date];
            return dates.map(date => ({ ...task, scheduled_date: date }));
        });
        if (expanded.length > 50) { setReferenceError('Choose fewer weekdays: a batch can contain at most 50 tasks.'); return; }
        const files = expanded.flatMap(task => task.files);
        if (files.length > 50 || files.reduce((total, file) => total + file.size, 0) > 200 * 1024 * 1024) { setReferenceError('The batch can include up to 50 files and 200 MB in total.'); return; }
        if (files.some(file => file.size > 50 * 1024 * 1024)) { setReferenceError('Each file must be 50 MB or smaller.'); return; }
        if (form.data.tasks.some(task => task.links.filter(link => link.trim()).length > 20)) { setReferenceError('Each task can have up to 20 links.'); return; }
        setReferenceError('');
        form.transform(data => ({ ...data, tasks: expanded }));
        form.post('/clients-calendar/tasks/batch', { preserveScroll: true, forceFormData: true, onSuccess: onClose });
    };

    const updateReferences = (index: number, changes: Partial<Pick<BatchRow, 'files' | 'links'>>) => {
        form.setData(current => ({ ...current, tasks: current.tasks.map((row, i) => i === index ? { ...row, ...changes } : row) }));
    };

    const updateRow = <K extends keyof TaskFormData>(index: number, key: K, value: TaskFormData[K]) => {
        form.setData(current => ({ ...current, tasks: current.tasks.map((row, i) => i === index ? { ...row, [key]: value } : row) }));
        form.clearErrors();
    };

    return (
        <div className="modal-backdrop" onClick={() => !form.processing && onClose()}>
            <div ref={modalRef} className="modal batch-task-modal calendar-action-sheet" role="dialog" aria-modal="true" aria-labelledby="batch-task-title" onClick={event => event.stopPropagation()}>
                <header className="calendar-action-heading"><h3 id="batch-task-title">Add Task</h3><button type="button" aria-label="Close tasks" onClick={onClose} disabled={form.processing}>×</button></header>
                <form onSubmit={submit}>
                    <fieldset disabled={form.processing} className="batch-task-fields">
                        <div className="batch-section-heading"><div><span className="batch-section-number" data-ui-copy="copy-365e1b86923f">01</span><div><h4 data-ui-copy="copy-4263c696e279">Assignment</h4><p data-ui-copy="copy-7ac8e0cb61f8">Applies to every task below</p></div></div></div>
                        <div className="batch-task-shared">
                            <div className="form-group"><span className="form-label" data-ui-copy="copy-30a102b1bf68">Client</span>
                                <AvatarSelect logo label="Select client" value={form.data.client_id} items={clients.map(client => ({ ...client, image: client.main_logo_url }))} onChange={value => { form.setData(current => ({ ...current, client_id: value })); form.clearErrors('client_id'); setReferenceError(''); }} />
                                {errors.client_id && <span className="form-error">{errors.client_id}</span>}
                            </div>
                            <div className="batch-assignment-targets"><div className="form-group"><span className="form-label" data-ui-copy="copy-0980a2efa458">Employee</span>
                                <AvatarSelect label="Select employee" value={form.data.user_id} items={users.map(user => ({ ...user, image: user.avatar_url }))} onChange={value => { form.setData(current => ({ ...current, user_id: value, role_id: '' })); form.clearErrors('user_id'); setReferenceError(''); }} />
                                {errors.user_id && <span className="form-error">{errors.user_id}</span>}
                            </div>
                            <div className="form-group"><span className="form-label">Role</span>
                                <AvatarSelect label="Select role" value={form.data.role_id} items={assignmentRoles} onChange={value => { form.setData(current => ({ ...current, role_id: value, user_id: '' })); form.clearErrors(); setReferenceError(''); }} />
                                {errors.role_id && <span className="form-error">{errors.role_id}</span>}
                            </div></div>
                            {form.data.role_id && <small>One shared task for all active members of this role.</small>}
                        </div>
                        {errors.tasks && <p className="form-error" role="alert">{errors.tasks}</p>}
                        {referenceError && <p className="form-error" role="alert">{referenceError}</p>}
                        <div className="batch-section-heading batch-work-heading"><div><span className="batch-section-number" data-ui-copy="copy-214499a244d0">02</span><div><h4 data-ui-copy="copy-a65ab9fed5ab">Tasks</h4><p data-ui-copy="copy-7ebd1514cc2d">Add the details for each task</p></div></div><span className="batch-count">{form.data.tasks.length} {form.data.tasks.length === 1 ? <span data-ui-copy="copy-cdae6997c5c5">{"task"}</span> : <span data-ui-copy="copy-4f76427d49eb">{"tasks"}</span>}</span></div>
                        <div className="batch-task-rows">
                            {form.data.tasks.map((row, index) => (
                                <section key={index} className="batch-task-row" aria-label={`Task ${index + 1}`}>
                                    <div className="batch-task-row-heading"><h4><span data-ui-copy="copy-97f56062b2de">Task </span>{String(index + 1).padStart(2, '0')}</h4>
                                        <button type="button" className="btn btn-ghost btn-sm" disabled={form.data.tasks.length === 1} aria-label={`Remove task ${index + 1}`} onClick={() => {
                                            form.setData(current => ({ ...current, tasks: current.tasks.filter((_, i) => i !== index) })); form.clearErrors();
                                        }}><Icon name="trash" /><span data-ui-copy="copy-c80c546cb090">Remove</span></button></div>
                                    <div className="batch-task-content"><div className="batch-task-details"><TaskFormFields clients={clients} users={users} workTypes={workTypes} showUserSelector={false} showClientSelector={false}  fieldPrefix={`Task ${index + 1}`}
                                        form={{ data: row, setData: (key, value) => updateRow(index, key, value), errors: Object.fromEntries(Object.entries(errors).filter(([key]) => key.startsWith(`tasks.${index}.`)).map(([key, value]) => [key.split('.').pop()!, value])) }}
                                        labels={{ prepareDay: settings.calendar_prepare_day_text, postDay: 'Date', productionDay: settings.calendar_production_day_text, cgiDay: settings.calendar_cgi_day_text }}
                                        modeColors={{ post: settings.day_color_post, prepare: settings.day_color_prepare, both: settings.calendar_action_button_bg_color, production: settings.day_color_production, cgi: settings.day_color_cgi }} />
                                        <fieldset className="task-weekdays"><legend>Repeat this month <small>optional</small></legend>
                                            <div>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day, weekday) => <button type="button" key={day} aria-label={['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][weekday]} aria-pressed={row.repeat_weekdays?.includes(weekday) || false} onClick={() => form.setData(current => ({ ...current, tasks: current.tasks.map((task, i) => i !== index ? task : { ...task, repeat_weekdays: task.repeat_weekdays?.includes(weekday) ? task.repeat_weekdays.filter(value => value !== weekday) : [...(task.repeat_weekdays || []), weekday] }) }))}>{day}</button>)}</div>
                                            {!!row.repeat_weekdays?.length && <p>{monthlyTaskDates(defaultDate, row.repeat_weekdays).length} tasks in {defaultDate.slice(0,7)} · {monthlyTaskDates(defaultDate, row.repeat_weekdays).map(date => date.slice(8)).join(', ')}</p>}
                                        </fieldset></div>
                                    <div className="task-reference-form">
                                        <div className="task-reference-heading"><div><strong><span data-ui-copy="copy-fcc1340658c9">References </span><span data-ui-copy="copy-33bb5ca8e420">optional</span></strong><small data-ui-copy="copy-ad92c5726ec7">Files and links for this task</small></div></div>
                                        <label className="task-reference-upload"><span className="task-upload-icon"><Icon name="plus" size={18} /></span><span><strong data-ui-copy="copy-4e75094415f4">Add files</strong><small data-ui-copy="copy-8b01ba024c85">Images, PDFs and more · 50 MB each</small></span><input type="file" multiple aria-label={`Add files to task ${index + 1}`} onChange={event => { const files = Array.from(event.target.files || []); if (row.files.length + files.length > 10) setReferenceError('Each task can have up to 10 files.'); else { setReferenceError(''); updateReferences(index, { files: [...row.files, ...files] }); } event.target.value = ''; }} /></label>
                                        {row.files.length > 0 && <ul className="task-reference-list">{row.files.map((file, fileIndex) => <li key={`${file.name}-${fileIndex}`}><span title={file.type.startsWith("image/") ? undefined : file.name}>{file.type.startsWith("image/") ? "Image" : file.name}</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => updateReferences(index, { files: row.files.filter((_, i) => i !== fileIndex) })} data-ui-copy="copy-6ea937f7a04d">×</button></li>)}</ul>}
                                        {Object.entries(errors).filter(([key]) => key.startsWith(`tasks.${index}.files`)).map(([key, value]) => <p key={key} className="form-error" role="alert">{value}</p>)}
                                        <div className="task-reference-link-label"><span data-ui-copy="copy-a15c16b1e745">Links </span><span data-ui-copy="copy-33bb5ca8e420">optional</span></div>
                                        <div className="task-link-fields">{row.links.map((link, linkIndex) => <div className="task-link-row" key={linkIndex}><input type="url" className="form-input" aria-label={`Link ${linkIndex + 1} for task ${index + 1}`} placeholder="https://…" value={link} onChange={event => updateReferences(index, { links: row.links.map((value, i) => i === linkIndex ? event.target.value : value) })} data-ui-placeholder="copy-abe4af3f9544" />{row.links.length > 1 && <button type="button" aria-label={`Remove link ${linkIndex + 1}`} onClick={() => updateReferences(index, { links: row.links.filter((_, i) => i !== linkIndex) })} data-ui-copy="copy-6ea937f7a04d">×</button>}</div>)}</div>
                                        <button type="button" className="task-add-link" disabled={row.links.length >= 20} onClick={() => updateReferences(index, { links: [...row.links, ''] })}><Icon name="plus" size={14} /><span data-ui-copy="copy-b02311a30c2a">Add link</span></button>
                                        {Object.entries(errors).filter(([key]) => key.startsWith(`tasks.${index}.links`)).map(([key, value]) => <p key={key} className="form-error" role="alert">{value}</p>)}
                                    </div></div>
                                </section>
                            ))}
                        </div>

                    </fieldset>
                    <footer className="batch-task-footer">
                        <button type="button" className="btn btn-secondary batch-add-row" disabled={form.data.tasks.length >= 50} onClick={() => {
                            form.setData(current => ({ ...current, tasks: [...current.tasks, emptyRow(defaultDate)] }));
                        }}><Icon name="plus" /><span data-ui-copy="copy-fea5af42315f">Add task</span></button>
                        <span className="batch-task-help">{form.data.tasks.length} {form.data.tasks.length === 1 ? <span data-ui-copy="copy-cdae6997c5c5">{"task"}</span> : <span data-ui-copy="copy-4f76427d49eb">{"tasks"}</span>}</span>
                        <button type="button" className="btn btn-secondary" disabled={form.processing} onClick={onClose} data-ui-copy="copy-3693496b1147">Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={form.processing}>{form.processing ? <span data-ui-copy="copy-ddbe4d4d2bcb">{"Saving…"}</span> : `Save ${plannedTaskCount === 1 ? 'Task' : `All ${plannedTaskCount} Tasks`}`}</button>
                    </footer>
                </form>
            </div>
        </div>
    );
}
