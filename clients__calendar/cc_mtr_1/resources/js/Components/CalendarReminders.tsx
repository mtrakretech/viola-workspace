import { useState, useEffect } from 'react';
import Icon from '@/Components/Icon';
import { router } from '@inertiajs/react';
import { AlarmClock, Trash2 } from 'lucide-react';

export type CalendarReminder = { id: number; note: string; remind_at: string; employee: string; client: string; client_logo: string | null; employee_avatar: string | null };

function ReminderImage({ src, name }: { src: string | null; name: string }) {
    const [failed, setFailed] = useState(false);
    return <div className="reminder-square">{src && !failed ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} /> : <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || '?'}</span>}</div>;
}

export function CalendarReminders({ reminders, showEmpty = false, canDelete = false }: { reminders: CalendarReminder[]; showEmpty?: boolean; canDelete?: boolean }) {
    useEffect(() => {
        if (!reminders.length) return;
        const refresh = () => { if (!document.hidden) router.reload({ only: ['calendarReminders', 'reminderTaskIds', 'taskReminderTimes'] }); };
        const timer = window.setInterval(refresh, 15000);
        window.addEventListener('focus', refresh);
        return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
    }, [reminders.length]);
    if (!reminders.length && !showEmpty) return null;
    return <section className="calendar-reminders" aria-label="Reminders">
        <div className="reminders-heading"><div><h4><AlarmClock size={18} aria-hidden="true" /> Reminders</h4><p>Keep track of what's coming up</p></div><span className="reminders-count">{reminders.length}</span></div>
        {reminders.length ? <div className="reminders-list">{reminders.map(reminder => {
            const date = new Date(reminder.remind_at.replace(' ', 'T') + '+03:00');
            const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', day: '2-digit', month: 'short', year: 'numeric' }).format(date);
            const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', hour: 'numeric', minute: '2-digit', hour12: true }).format(date).toUpperCase();
            return <article className="calendar-reminder" key={reminder.id}>
                <div className="reminder-client-card" aria-label={`Client: ${reminder.client}`}><ReminderImage src={reminder.client_logo} name={reminder.client} /></div>
                <div className="reminder-details-card">{canDelete && <button type="button" className="reminder-delete" aria-label="Delete reminder" onClick={() => router.delete(`/clients-calendar/calendar/reminders/${reminder.id}`, { preserveScroll: true })}><Trash2 size={14} /></button>}<div className="reminder-body"><strong>{reminder.note}</strong><span>{reminder.client} <span aria-hidden="true">·</span> {reminder.employee}</span></div>
                <div className="reminder-when"><span><Icon name="calendar" size={14} /> {day}</span><strong><Icon name="clock" size={14} /> {time}</strong></div></div>
                <div className="reminder-employee" aria-label={`Assigned to ${reminder.employee}`}><ReminderImage src={reminder.employee_avatar} name={reminder.employee} /></div>
            </article>;
        })}</div> : <div className="reminders-empty">No reminders yet. Add one from a day in the calendar.</div>}
    </section>;
}
