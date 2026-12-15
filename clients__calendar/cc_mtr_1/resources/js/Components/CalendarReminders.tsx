import { reminderPeriod } from '@/lib/reminderPeriods';
import ReminderTrack from './ReminderTrack';
import { useState, useEffect, useRef } from 'react';
import Icon from '@/Components/Icon';
import { router, usePage } from '@inertiajs/react';
import { AlarmClock, Check } from 'lucide-react';

export type CalendarReminder = { id: number; can_complete?: boolean; employees?: { id: number; name: string; avatar: string | null }[]; user_id?: number; note: string; remind_at: string; employee: string; client: string; client_logo: string | null; client_primary_color?: string | null; employee_avatar: string | null };

function ReminderImage({ src, name }: { src: string | null; name: string }) {
    const [failed, setFailed] = useState(false);
    return <div className="reminder-square">{src && !failed ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} /> : <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || '?'}</span>}</div>;
}

export function CalendarReminders({ reminders, showEmpty = false, canDelete = false, withClock = false }: { reminders: CalendarReminder[]; showEmpty?: boolean; canDelete?: boolean; withClock?: boolean }) {
    const { auth } = usePage<any>().props;
    const [saving, setSaving] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [now, setNow] = useState(Date.now());
    useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
    const [revealed, setRevealed] = useState<number | null>(null);
    const swipeStart = useRef<{x:number;y:number} | null>(null);
    useEffect(() => {
        const refresh = () => { if (!document.hidden && document.documentElement.dataset.workspaceActive !== 'false') router.reload({ only: ['calendarReminders', 'reminderTaskIds', 'taskReminderTimes'] }); };
        const timer = window.setInterval(refresh, 15000);
        window.addEventListener('focus', refresh);
        return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
    }, [reminders.length]);
    if (!reminders.length && !showEmpty) return null;
    return <section className={"calendar-reminders" + (withClock ? " has-clock" : "")} aria-label="Reminders" tabIndex={-1}>
        <div role="alert" className="reminder-complete-error">{error}</div><div className="reminders-heading"><div><h4><AlarmClock size={18} aria-hidden="true" /> Reminders</h4><p>Keep track of what's coming up</p></div><span className="reminders-count">{reminders.length}</span></div>
        {withClock && <ReminderTrack reminders={reminders} embedded />}
        {reminders.length ? <div className="reminders-list">{reminders.map(reminder => {
            const date = new Date(reminder.remind_at.replace(' ', 'T') + '+03:00');
            const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', day: '2-digit', month: 'short', year: 'numeric' }).format(date);
            const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Baghdad', hour: 'numeric', hourCycle: 'h23' }).format(date));
            const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', hour: 'numeric', minute: '2-digit', hour12: true }).format(date).replace(/am|pm/i, reminderPeriod(hour).label);
            const canComplete = (reminder.can_complete ?? (!auth.isClient && reminder.user_id === auth.user.id)) && date.getTime() < now;
            return <article className="calendar-reminder" key={reminder.id}>
                <div className="reminder-client-card" aria-label={`Client: ${reminder.client}`}><ReminderImage src={reminder.client_logo} name={reminder.client} /></div>
                <div className={'reminder-details-card' + (revealed === reminder.id ? ' is-revealed' : '')} tabIndex={canComplete ? 0 : undefined} role="group" aria-label={canComplete ? `${reminder.note}. Click or swipe left to show Done` : reminder.note} onClick={event => { if (canComplete && !(event.target as HTMLElement).closest('button')) setRevealed(revealed === reminder.id ? null : reminder.id); }} onKeyDown={event => { if (!canComplete || event.target !== event.currentTarget) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setRevealed(revealed === reminder.id ? null : reminder.id); } if (event.key === 'Escape') setRevealed(null); }} onTouchStart={event => { if (!canComplete) return; swipeStart.current = {x:event.touches[0].clientX,y:event.touches[0].clientY}; }} onTouchEnd={event => { const start = swipeStart.current; swipeStart.current = null; if (!canComplete || !start) return; const dx = event.changedTouches[0].clientX-start.x, dy = event.changedTouches[0].clientY-start.y; if (Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)) setRevealed(dx<0 ? reminder.id : null); }}>{canComplete && <button type="button" className="reminder-done" aria-hidden={revealed !== reminder.id} tabIndex={revealed === reminder.id ? 0 : -1} disabled={saving !== null} title="Mark reminder done" aria-label={`Mark ${reminder.note} done`} onClick={() => { setSaving(reminder.id); setError(''); router.post(`/clients-calendar/calendar/reminders/${reminder.id}/complete`, {}, { preserveScroll: true, onError: () => setError('Could not complete reminder. Please try again.'), onFinish: () => setSaving(null) }); }}><Check size={24} strokeWidth={2.5} aria-hidden="true" /></button>}<div className="reminder-body"><small className="reminder-client-name" dir="auto">{reminder.client}</small><strong dir="auto" className="text-start">{reminder.note}</strong></div>
                <div className="reminder-when"><span><Icon name="calendar" size={14} /> {day}</span><strong dir="ltr"><Icon name="clock" size={14} /> <bdi>{time}</bdi></strong></div></div>
                <div className="reminder-employee" aria-label={`Assigned to ${reminder.employee}`}>{reminder.employees?.length ? <div className="reminder-assignee-stack">{reminder.employees.map(employee => <span key={employee.id} title={employee.name}><ReminderImage src={employee.avatar} name={employee.name} /></span>)}</div> : <ReminderImage src={reminder.employee_avatar} name={reminder.employee} />}</div>

            </article>;
        })}</div> : <div className="reminders-empty">No reminders yet. Add one from a day in the calendar.</div>}
    </section>;
}
