import '../../../../../../src/workspace-dialog.css';
import { GlassButton } from '../../../../../../src/components/ui/glass-button';
import TaskFormFields, {
    buildTaskFormData,
    TaskFormData,
} from '@/Components/TaskFormFields';
import { Client, PageProps, Task, WorkType } from '@/types';
import { useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { CalendarSettings } from './calendarConfig';
import BatchTaskForm from './BatchTaskForm';
import { Trash2 } from 'lucide-react';


export default function TaskFormModal({
    clients,
    workTypes,
    users,
    task,
    defaultDate,
    settings,
    onClose,
    onDelete,
}: {
    clients: Client[];
    workTypes: WorkType[];
    users: { id: number; name: string }[];
    task: Task | null;
    defaultDate: string;
    settings: CalendarSettings;
    onClose: () => void;
    onDelete?: (task: Task) => void;
}) {
    const form = useForm<TaskFormData & { space_notes: { id: number; content: string }[] }>({ ...buildTaskFormData(task, defaultDate), space_notes: (task?.space_nodes || []).filter(node => ['text', 'note', 'comment', 'list'].includes(node.kind)).map(node => ({ id: node.id, content: node.content || '' })) });

    const { auth } = usePage<PageProps>().props;
    const [files, setFiles] = useState<File[]>([]);
    const [links, setLinks] = useState<string[]>(['']);
    const [removed, setRemoved] = useState<number[]>([]);
    const [referenceError, setReferenceError] = useState('');
    const panelRef = useRef<HTMLDivElement>(null);
    const canDelete = !auth.isClient && (auth.isSuperAdmin || auth.user.roles?.some(role => role.slug === 'viola-staff') || (auth.permissions.includes('delete-tasks') && (task?.user_id === auth.user.id || task?.assignees?.some(member => member.id === auth.user.id))));
    const hasSpace = !!task?.space_nodes?.length;
    useEffect(() => {
        if (!task) return;
        window.parent.postMessage({ type: 'viola:task-editor', open: true }, window.location.origin);
        return () => window.parent.postMessage({ type: 'viola:task-editor', open: false }, window.location.origin);
    }, [task?.id]);


    useEffect(() => {
        if (!task) return;
        const prior = document.activeElement as HTMLElement | null;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const viewport = window.visualViewport;
        const resize = () => {
            const overlay = panelRef.current?.parentElement;
            overlay?.style.setProperty('--modal-viewport-height', (viewport?.height ?? window.innerHeight) + 'px');
            overlay?.style.setProperty('--modal-viewport-top', (viewport?.offsetTop ?? 0) + 'px');
        };
        resize();
        viewport?.addEventListener('resize', resize);
        viewport?.addEventListener('scroll', resize);
        panelRef.current?.querySelector<HTMLElement>('[aria-label="Close"]')?.focus();
        const keydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !form.processing) { event.preventDefault(); onClose(); }
            if (event.key !== 'Tab') return;
            const controls = [...(panelRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]') ?? [])].filter(el => el.getClientRects().length);
            const first = controls[0], last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        };
        document.addEventListener('keydown', keydown);
        return () => {
            document.body.style.overflow = previous;
            document.removeEventListener('keydown', keydown);
            viewport?.removeEventListener('resize', resize);
            viewport?.removeEventListener('scroll', resize);
            prior?.focus();
        };
    }, [task?.id, form.processing, onClose]);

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
        <div className="modal-backdrop workspace-centered-overlay" onClick={onClose}>
            <div ref={panelRef} className="modal calendar-edit-task-modal workspace-centered-panel" role="dialog" aria-modal="true" aria-labelledby="calendar-edit-title" onClick={event => event.stopPropagation()}>
                <header className="calendar-edit-heading"><div><h3 className="modal-title" id="calendar-edit-title">{task ? <span data-ui-copy="copy-771d3f2e98cc">{"Edit task"}</span> : <span data-ui-copy="copy-5a3dcbb71987">{"New task"}</span>}</h3></div><span style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>{canDelete && onDelete && <GlassButton type="button" size="icon" className="workspace-editor-close" disabled={form.processing} onClick={() => onDelete(task)} aria-label="Delete task" title="Delete task"><Trash2 size={18} aria-hidden="true" /></GlassButton>}<GlassButton type="button" className="workspace-editor-close" onClick={onClose} aria-label="Close">×</GlassButton></span></header>

                <form onSubmit={submit}>
                    <div className="calendar-edit-fields"><TaskFormFields
                        form={form}
                        showNotes={false}
                        showWorkType={false}
                        showUserSelector={auth.isSuperAdmin}
                        showClientSelector={auth.isSuperAdmin}
                        clients={clients}
                        workTypes={workTypes}
                        users={users}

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
                    /></div>


                    <section className="edit-task-notes"><h4>Notes</h4><div className="task-note-grid">
                        {(form.data.notes || !form.data.space_notes.length) && <textarea className="form-textarea" aria-label="Task notes" rows={3} maxLength={1000} value={form.data.notes} onChange={event => form.setData('notes', event.target.value)} />}
                        {form.errors.notes && <p role="alert">{form.errors.notes}</p>}
                        {form.data.space_notes.map((note, index) => <div key={note.id}>
                            <label className="form-label" htmlFor={'linked-note-' + note.id}>{task.space_nodes?.find(node => node.id === note.id)?.title || 'Note ' + (index + 1)}</label>
                            <textarea id={'linked-note-' + note.id} className="form-textarea" aria-label={form.data.space_notes.length > 1 ? 'Note ' + (index + 1) : 'Notes'} rows={3} maxLength={10000} value={note.content} onChange={event => form.setData('space_notes', form.data.space_notes.map(value => value.id === note.id ? { ...value, content: event.target.value } : value))} />
                        </div>)}
                        </div>{Object.entries(form.errors).filter(([key]) => key.startsWith('space_notes')).map(([key, error]) => <p key={key} role="alert">{error}</p>)}
                    </section>
                    {hasSpace && <>
                        <section className="edit-task-references task-gallery"><h4>References</h4>{task.space_nodes?.flatMap(node => [
                            ...(node.url && node.file_name ? [{ url: node.url, name: node.file_name }] : []),
                            ...(node.assets || []).filter(asset => asset.kind === 'file'),
                        ]).map((asset, index) => <div className="edit-task-reference" key={index}>{/\.(jpe?g|png|gif|webp)$/i.test(asset.name) ? <a className="task-gallery-photo" href={asset.url} target="_blank" rel="noreferrer" aria-label="Open reference image"><img src={asset.url} alt="Reference" loading="lazy" /></a> : <a href={asset.url} target="_blank" rel="noreferrer">{asset.name}</a>}</div>)}</section>
                        {task.space_nodes?.some(node => (node.url && !node.file_name) || node.assets?.some(asset => asset.kind === 'link')) && <section className="task-reference-links"><h4>Links Reference</h4><div>{task.space_nodes?.flatMap(node => [
                            ...(node.url && !node.file_name ? [{ url: node.url }] : []),
                            ...(node.assets || []).filter(asset => asset.kind === 'link'),
                        ]).map((link, index) => <a key={index} href={link.url} target="_blank" rel="noreferrer"><span aria-hidden="true">↗</span><span>{link.url}</span><span className="task-link-open">Open</span></a>)}</div></section>}
                    </>}
                    {(!hasSpace || !!task.references?.length) && <div className="edit-task-references">
                        <h4 data-ui-copy="copy-d5140421aa6e">References</h4>
                        {(task.references || []).filter(reference => !removed.includes(reference.id)).map(reference => <div className="edit-task-reference" key={reference.id}>
                            {reference.preview_url && <a href={reference.url} target="_blank" rel="noreferrer"><img src={reference.preview_url} alt={reference.name} /></a>}
                            <a href={reference.url} target="_blank" rel="noreferrer">{reference.name}</a>
                            <button type="button" aria-label={`Remove ${reference.name}`} onClick={() => setRemoved(current => [...current, reference.id])} data-ui-copy="copy-d1395e115a29">×</button>
                        </div>)}
                        <label className="task-reference-upload"><span><strong data-ui-copy="copy-d66612f903e3">Add files</strong><small data-ui-copy="copy-8a89f702c145">Images, PDFs and more · 50 MB each</small></span><input type="file" multiple onChange={event => { setFiles(current => [...current, ...Array.from(event.target.files || [])]); event.target.value = ''; }} /></label>
                        {files.map((file, index) => <div className="edit-task-reference" key={`${file.name}-${index}`}><span>{file.type.startsWith("image/") ? "Image" : file.name}</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles(current => current.filter((_, i) => i !== index))} data-ui-copy="copy-d1395e115a29">×</button></div>)}
                        <label className="task-reference-link-label" data-ui-copy="copy-2cb5e3f899d1">Links</label>
                        {links.map((link, index) => <div className="edit-task-link" key={index}><input className="form-input" type="url" aria-label={`Link ${index + 1}`} placeholder="https://..." value={link} onChange={event => setLinks(current => current.map((value, i) => i === index ? event.target.value : value))} data-ui-placeholder="copy-e257272dd0ab" />{links.length > 1 && <button type="button" aria-label={`Remove link ${index + 1}`} onClick={() => setLinks(current => current.filter((_, i) => i !== index))} data-ui-copy="copy-d1395e115a29">×</button>}</div>)}
                        <button type="button" className="edit-task-add-link" onClick={() => setLinks(current => [...current, ''])} data-ui-copy="copy-d202f3e50f3b">+ Add link</button>
                        {referenceError && <p className="form-error" role="alert">{referenceError}</p>}
                        {Object.entries(form.errors).filter(([key]) => /^(files|links|removed_references)/.test(key)).map(([key, error]) => <p className="form-error" role="alert" key={key}>{error}</p>)}
                    </div>}

                    <div className="modal-actions" style={{ marginTop: '24px' }}>
                        {Array.from(new Set(task.space_nodes?.map(node => node.space_id) || [])).map((spaceId, index, spaces) => <a key={spaceId} className="btn btn-secondary" href={`/clients-calendar/spaces/${spaceId}`}>Back to Space{spaces.length > 1 ? ` ${index + 1}` : ''}</a>)}

                        <GlassButton type="submit" className="workspace-editor-primary" disabled={form.processing}>
                            {form.processing ? <span data-ui-copy="copy-eb7c40e2ec41">{"Saving..."}</span> : task ? <span data-ui-copy="copy-b04d3051dfbf">{"Update Task"}</span> : <span data-ui-copy="copy-c23a7ca20e17">{"Create Task"}</span>}
                        </GlassButton>
                    </div>
                </form>

            </div>
        </div>
    );
}
