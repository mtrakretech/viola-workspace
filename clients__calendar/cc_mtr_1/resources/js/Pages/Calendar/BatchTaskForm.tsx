import Icon from '@/Components/Icon';
import TaskFormFields, { createEmptyTaskForm, type TaskFormData } from '@/Components/TaskFormFields';
import { type Client, type WorkType } from '@/types';
import { useForm } from '@inertiajs/react';
import { type FormEvent, useEffect, useRef } from 'react';
import { type CalendarSettings } from './calendarConfig';

export default function BatchTaskForm({ clients, workTypes, users, defaultDate, settings, onClose }: {
    clients: Client[];
    workTypes: WorkType[];
    users: { id: number; name: string }[];
    defaultDate: string;
    settings: CalendarSettings;
    onClose: () => void;
}) {
    const form = useForm({ user_id: '', client_id: '', tasks: [createEmptyTaskForm('post', defaultDate)] });
    const errors = form.errors as Record<string, string>;
    const modalRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !form.processing) onClose();
            if (event.key === 'Tab') {
                const controls = [...(modalRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled)') ?? [])];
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
        form.post('/clients-calendar/tasks/batch', { preserveScroll: true, onSuccess: onClose });
    };

    const updateRow = <K extends keyof TaskFormData>(index: number, key: K, value: TaskFormData[K]) => {
        form.setData(current => ({ ...current, tasks: current.tasks.map((row, i) => i === index ? { ...row, [key]: value } : row) }));
        form.clearErrors();
    };

    return (
        <div className="modal-backdrop" onClick={() => !form.processing && onClose()}>
            <div ref={modalRef} className="modal batch-task-modal" role="dialog" aria-modal="true" aria-labelledby="batch-task-title" onClick={event => event.stopPropagation()}>
                <header className="batch-task-header">
                    <div><h3 className="modal-title" id="batch-task-title"><Icon name="layers" size={24} /> Add Tasks</h3>
                        <p className="batch-task-help">One client, one employee. Plan each task separately and save them together.</p></div>
                    <button type="button" className="btn btn-ghost" aria-label="Close" onClick={onClose} disabled={form.processing}><Icon name="close" /></button>
                </header>
                <form onSubmit={submit}>
                    <fieldset disabled={form.processing} className="batch-task-fields">
                        <div className="batch-task-shared">
                            <label className="form-group"><span className="form-label">Client</span>
                                <select autoFocus className="form-select" value={form.data.client_id} onChange={e => form.setData('client_id', e.target.value)} required>
                                    <option value="">Select client</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}
                                </select>{errors.client_id && <span className="form-error">{errors.client_id}</span>}
                            </label>
                            <label className="form-group"><span className="form-label">Employee</span>
                                <select className="form-select" value={form.data.user_id} onChange={e => form.setData('user_id', e.target.value)} required>
                                    <option value="">Select employee</option>{users.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
                                </select>{errors.user_id && <span className="form-error">{errors.user_id}</span>}
                            </label>
                        </div>
                        {errors.tasks && <p className="form-error" role="alert">{errors.tasks}</p>}
                        <div className="batch-task-rows">
                            {form.data.tasks.map((row, index) => (
                                <section key={index} className="batch-task-row" aria-label={`Task ${index + 1}`}>
                                    <div className="batch-task-row-heading"><h4>Task {String(index + 1).padStart(2, '0')}</h4>
                                        <button type="button" className="btn btn-ghost btn-sm" disabled={form.data.tasks.length === 1} aria-label={`Remove task ${index + 1}`} onClick={() => {
                                            form.setData(current => ({ ...current, tasks: current.tasks.filter((_, i) => i !== index) })); form.clearErrors();
                                        }}><Icon name="trash" /> Remove</button></div>
                                    <TaskFormFields clients={clients} users={users} workTypes={workTypes} showUserSelector={false} showClientSelector={false} showScheduleType={false} fieldPrefix={`Task ${index + 1}`}
                                        form={{ data: row, setData: (key, value) => updateRow(index, key, value), errors: Object.fromEntries(Object.entries(errors).filter(([key]) => key.startsWith(`tasks.${index}.`)).map(([key, value]) => [key.split('.').pop()!, value])) }}
                                        labels={{ prepareDay: settings.calendar_prepare_day_text, postDay: settings.calendar_post_day_text, productionDay: settings.calendar_production_day_text, cgiDay: settings.calendar_cgi_day_text }}
                                        modeColors={{ post: settings.day_color_post, prepare: settings.day_color_prepare, both: settings.calendar_action_button_bg_color, production: settings.day_color_production, cgi: settings.day_color_cgi }} />
                                </section>
                            ))}
                        </div>
                        <button type="button" className="btn btn-secondary batch-add-row" disabled={form.data.tasks.length >= 50} onClick={() => {
                            form.setData(current => ({ ...current, tasks: [...current.tasks, createEmptyTaskForm('post', defaultDate)] }));
                        }}><Icon name="plus" /> Add another task</button>
                    </fieldset>
                    <footer className="modal-actions batch-task-footer">
                        <span className="batch-task-help">{form.data.tasks.length} {form.data.tasks.length === 1 ? 'task' : 'tasks'} ready to schedule</span>
                        <button type="button" className="btn btn-secondary" disabled={form.processing} onClick={onClose}>Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={form.processing}>{form.processing ? 'Saving…' : `Save ${form.data.tasks.length === 1 ? 'Task' : `All ${form.data.tasks.length} Tasks`}`}</button>
                    </footer>
                </form>
            </div>
        </div>
    );
}
