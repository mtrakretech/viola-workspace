import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { Building2, CalendarDays, Trash2, UserRoundPen } from 'lucide-react';
import { GlassButton } from '../../../../../src/components/ui/glass-button';
import CalendarPersonPicker from '@/Components/CalendarPersonPicker';
import ConfirmModal from '@/Components/ConfirmModal';
import ReminderEmployees from '@/Components/ReminderEmployees';
import ReminderTimePicker from '@/Components/ReminderTimePicker';

export type EditableReminder = { id: number; client_id: number | null; subject_name: string | null; note: string; date: string; time: string; user_ids: number[] };
type Props = {
    clients: { id: number; name: string; main_logo_url?: string | null }[];
    employees: { id: number; name: string; avatar_url?: string }[];
    canAssign: boolean;
    date?: string;
    /** Given: this reminder is changed. Left out: a new one is added. */
    reminder?: EditableReminder;
    onClose: () => void;
};

export default function ReminderForm({ clients, employees, canAssign, date = '', reminder, onClose }: Props) {
    const viewportRef = useRef<HTMLDivElement>(null);
    const [client, setClient] = useState(reminder ? String(reminder.client_id ?? '') : clients.length === 1 ? String(clients[0].id) : '');
    const [users, setUsers] = useState<string[]>(reminder ? reminder.user_ids.map(String) : employees.length === 1 ? [String(employees[0].id)] : []);
    const [custom, setCustom] = useState(Boolean(reminder && !reminder.client_id));
    const [subject, setSubject] = useState(reminder?.subject_name ?? '');
    const [note, setNote] = useState(reminder?.note ?? '');
    const [day, setDay] = useState(reminder?.date ?? date);
    const [time, setTime] = useState(reminder?.time ?? '');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    useEffect(() => {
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
            const backdrop = viewportRef.current;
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
    }, []);
    const save = () => {
        setError(''); setSaving(true);
        const url = '/clients-calendar/calendar/reminders' + (reminder ? `/${reminder.id}` : '');
        router[reminder ? 'put' : 'post'](url, { client_id: custom ? null : client, subject_name: custom ? subject : null, ...(canAssign ? { user_ids: users } : {}), note, date: day, time }, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: onClose,
            onError: errors => setError(Object.values(errors)[0] || 'Could not save reminder.'),
            onFinish: () => setSaving(false),
        });
    };
    const remove = () => {
        setError(''); setSaving(true);
        router.delete(`/clients-calendar/calendar/reminders/${reminder!.id}`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: onClose,
            onError: () => setError('Could not delete reminder. Please try again.'),
            onFinish: () => { setSaving(false); setDeleting(false); },
        });
    };
    const title = reminder ? 'Edit Reminder' : 'Add Reminder';

    return createPortal(<div ref={viewportRef} className="calendar-reminder-sheet-backdrop" onClick={onClose}>
        <form role="dialog" aria-modal="true" aria-label={reminder ? 'Edit reminder' : 'Add reminder'} className="calendar-reminder-form calendar-action-sheet attendance-panel glass-surface RESTYLE2026" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.stopPropagation(); onClose(); } }} onSubmit={event => { event.preventDefault(); save(); }}>
            <div className="calendar-action-heading"><strong>{title}</strong><GlassButton type="button" size="icon" aria-label="Close reminder" onClick={onClose}>×</GlassButton></div>
            <div className="reminder-form-fields">
                <div className="reminder-subject-row">
                    {custom ? <label>Person or place name<input required maxLength={200} value={subject} onChange={event => setSubject(event.target.value)} placeholder="Type a name or place" /></label> : <CalendarPersonPicker label="Client" value={client} onChange={setClient} options={[{ id: '', name: 'Select client' }, ...clients.map(c => ({ id: String(c.id), name: c.name, image: c.main_logo_url }))]} />}
                    <button type="button" className="reminder-subject-toggle" aria-pressed={custom} aria-label={custom ? 'Choose a client' : 'Other person or place'} title={custom ? 'Choose a client' : 'Other person or place'} onClick={() => setCustom(!custom)}>{custom ? <Building2 size={20} /> : <UserRoundPen size={20} />}</button>
                </div>
                <div className="reminder-employee-date-row">
                    {canAssign && <div className="reminder-assignees-field"><span className="reminder-field-label">Employees</span><ReminderEmployees value={users} onChange={setUsers} employees={employees} /></div>}
                    <label>Date<span className="reminder-date-control"><span className="reminder-date-value">{day ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(day + 'T12:00:00')) : 'Select date'}</span><CalendarDays size={18} aria-hidden="true" /><input aria-label="Reminder date" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} type="date" required value={day} onChange={event => setDay(event.target.value)} /></span></label>
                </div>
                <label>Note<input required maxLength={1000} value={note} onChange={event => setNote(event.target.value)} placeholder="" /></label>
                <label>Time<ReminderTimePicker value={time} onChange={setTime} /></label>
                {error && <p role="alert">{error}</p>}
            </div>
            <GlassButton type="submit" className="attendance-panel-submit" disabled={saving}>{saving ? 'Saving…' : reminder ? 'Save changes' : 'Schedule Reminder'}</GlassButton>
            {reminder && <button type="button" className="reminder-delete" disabled={saving} onClick={() => setDeleting(true)}><Trash2 size={15} aria-hidden="true" /> Delete reminder</button>}
        </form>
        {/* Inside this layer, so it stands above the window. */}
        <div onClick={event => event.stopPropagation()}><ConfirmModal isOpen={deleting} type="danger" title="Delete this reminder?" message={reminder && reminder.user_ids.length > 1 ? `It is deleted for all ${reminder.user_ids.length} people. It can't be undone.` : "It can't be undone."} confirmText="Delete" isProcessing={saving} onCancel={() => setDeleting(false)} onConfirm={remove} /></div>
    </div>, document.body);
}
