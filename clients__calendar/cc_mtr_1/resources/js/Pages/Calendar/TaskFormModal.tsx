import TaskFormFields, {
    buildTaskFormData,
    TaskFormData,
} from '@/Components/TaskFormFields';
import { Client, Task, WorkType } from '@/types';
import { useForm } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import { CalendarSettings } from './calendarConfig';
import BatchTaskForm from './BatchTaskForm';

export default function TaskFormModal({
    clients,
    workTypes,
    users,
    task,
    defaultDate,
    settings,
    onClose,
}: {
    clients: Client[];
    workTypes: WorkType[];
    users: { id: number; name: string }[];
    task: Task | null;
    defaultDate: string;
    settings: CalendarSettings;
    onClose: () => void;
}) {
    const form = useForm<TaskFormData>(buildTaskFormData(task, defaultDate));

    const [files, setFiles] = useState<File[]>([]);
    const [links, setLinks] = useState<string[]>(['']);
    const [removed, setRemoved] = useState<number[]>([]);
    const [referenceError, setReferenceError] = useState('');

    if (!task) {
        return <BatchTaskForm clients={clients} workTypes={workTypes} users={users} defaultDate={defaultDate} settings={settings} onClose={onClose} />;
    }

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const remaining = (task?.references || []).filter(reference => !removed.includes(reference.id));
        if (remaining.filter(reference => reference.kind === 'file').length + files.length > 10 || files.some(file => file.size > 50 * 1024 * 1024)) { setReferenceError('Up to 10 files, 50 MB each.'); return; }
        if (remaining.filter(reference => reference.kind === 'link').length + links.filter(link => link.trim()).length > 20) { setReferenceError('Up to 20 links per task.'); return; }
        setReferenceError('');
        form.transform(data => ({ ...data, _method: 'put', files, links: links.filter(link => link.trim()), removed_references: removed }));
        const options = {
            preserveScroll: true,
            onSuccess: () => onClose(),
        };

        if (task) {
            form.post(`/clients-calendar/tasks/${task.id}`, { ...options, forceFormData: true });
            return;
        }

        form.post('/clients-calendar/tasks', options);
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal calendar-edit-task-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-edit-title" onClick={event => event.stopPropagation()}>
                <header className="calendar-edit-heading"><div><span>CALENDAR / TASK</span><h3 className="modal-title" id="calendar-edit-title">{task ? 'Edit task' : 'New task'}</h3><p>Update the details below.</p></div><button type="button" onClick={onClose} aria-label="Close">×</button></header>

                <form onSubmit={submit}>
                    <TaskFormFields
                        form={form}
                        clients={clients}
                        workTypes={workTypes}
                        users={users}
                        showScheduleType={false}
                        labels={{
                            prepareDay: settings.calendar_prepare_day_text,
                            postDay: settings.calendar_post_day_text,
                            productionDay: settings.calendar_production_day_text,
                            cgiDay: settings.calendar_cgi_day_text,
                        }}
                        modeColors={{
                            post: settings.day_color_post,
                            prepare: settings.day_color_prepare,
                            both: settings.calendar_action_button_bg_color,
                            production: settings.day_color_production,
                            cgi: settings.day_color_cgi,
                        }}
                    />


                    <div className="edit-task-references">
                        <h4>References</h4><p>Files and links for this task</p>
                        {(task.references || []).filter(reference => !removed.includes(reference.id)).map(reference => <div className="edit-task-reference" key={reference.id}>
                            {reference.preview_url && <a href={reference.url} target="_blank" rel="noreferrer"><img src={reference.preview_url} alt={reference.name} /></a>}
                            <a href={reference.url} target="_blank" rel="noreferrer">{reference.name}</a>
                            <button type="button" aria-label={`Remove ${reference.name}`} onClick={() => setRemoved(current => [...current, reference.id])}>×</button>
                        </div>)}
                        <label className="task-reference-upload"><span><strong>Add files</strong><small>Images, PDFs and more · 50 MB each</small></span><input type="file" multiple onChange={event => { setFiles(current => [...current, ...Array.from(event.target.files || [])]); event.target.value = ''; }} /></label>
                        {files.map((file, index) => <div className="edit-task-reference" key={`${file.name}-${index}`}><span>{file.name}</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles(current => current.filter((_, i) => i !== index))}>×</button></div>)}
                        <label className="task-reference-link-label">Links</label>
                        {links.map((link, index) => <div className="edit-task-link" key={index}><input className="form-input" type="url" aria-label={`Link ${index + 1}`} placeholder="https://..." value={link} onChange={event => setLinks(current => current.map((value, i) => i === index ? event.target.value : value))} />{links.length > 1 && <button type="button" aria-label={`Remove link ${index + 1}`} onClick={() => setLinks(current => current.filter((_, i) => i !== index))}>×</button>}</div>)}
                        <button type="button" className="edit-task-add-link" onClick={() => setLinks(current => [...current, ''])}>+ Add link</button>
                        {referenceError && <p className="form-error" role="alert">{referenceError}</p>}
                        {Object.entries(form.errors).filter(([key]) => /^(files|links|removed_references)/.test(key)).map(([key, error]) => <p className="form-error" role="alert" key={key}>{error}</p>)}
                    </div>

                    <div className="modal-actions" style={{ marginTop: '24px' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={form.processing}>
                            {form.processing ? 'Saving...' : task ? 'Update Task' : 'Create Task'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
