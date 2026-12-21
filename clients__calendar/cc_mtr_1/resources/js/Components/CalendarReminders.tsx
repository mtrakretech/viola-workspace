import { reminderPeriod } from '@/lib/reminderPeriods';
import ReminderTrack from './ReminderTrack';
import { useState, useEffect, useMemo } from 'react';
import { router, usePage } from '@inertiajs/react';
import { AlarmClock, Check } from 'lucide-react';

export type CalendarReminder = { id: number; can_complete?: boolean; employees?: { id: number; name: string; avatar: string | null }[]; user_id?: number; note: string; remind_at: string; employee: string; client: string; client_logo: string | null; client_primary_color?: string | null; employee_avatar: string | null };

const ZONE = 'Asia/Baghdad';
const MAX_FACES = 3;

function ReminderImage({ src, name, className = 'reminder-square' }: { src: string | null; name: string; className?: string }) {
    const [failed, setFailed] = useState(false);
    return <span className={className} title={name}>{src && !failed ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} /> : <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || '?'}</span>}</span>;
}

const dayKey = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

/** "Today", "Tomorrow", or "Fri 26 Dec", in Baghdad time like the rest of the calendar. */
function dayLabel(date: Date, now: number) {
    const key = dayKey(date);
    if (key === dayKey(new Date(now))) return 'Today';
    if (key === dayKey(new Date(now + 86_400_000))) return 'Tomorrow';
    if (key === dayKey(new Date(now - 86_400_000))) return 'Yesterday';
    return new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}

function Faces({ reminder }: { reminder: CalendarReminder }) {
    const people = reminder.employees?.length ? reminder.employees : [{ id: 0, name: reminder.employee, avatar: reminder.employee_avatar }];
    const shown = people.slice(0, MAX_FACES);
    const extra = people.length - shown.length;
    return <div className="rmd-faces" aria-label={`Assigned to ${people.map(person => person.name).join(', ')}`}>
        {shown.map(person => <ReminderImage key={person.id || person.name} className="rmd-face" src={person.avatar} name={person.name} />)}
        {extra > 0 && <span className="rmd-face rmd-face-more" title={people.slice(MAX_FACES).map(person => person.name).join(', ')}>+{extra}</span>}
    </div>;
}

export function CalendarReminders({ reminders, showEmpty = false, canDelete = false, withClock = false }: { reminders: CalendarReminder[]; showEmpty?: boolean; canDelete?: boolean; withClock?: boolean }) {
    void canDelete;
    const { auth } = usePage<any>().props;
    const [saving, setSaving] = useState<number | null>(null);
    const [error, setError] = useState('');
    // Only decides which reminders are due; re-rendering the list every second was wasted work.
    const [now, setNow] = useState(Date.now());
    useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);
    useEffect(() => {
        const refresh = () => { if (!document.hidden && document.documentElement.dataset.workspaceActive !== 'false') router.reload({ only: ['calendarReminders', 'reminderTaskIds', 'taskReminderTimes'] }); };
        const timer = window.setInterval(refresh, 15000);
        window.addEventListener('focus', refresh);
        return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
    }, [reminders.length]);

    const groups = useMemo(() => {
        const result: { label: string; items: { reminder: CalendarReminder; date: Date }[] }[] = [];
        for (const reminder of reminders) {
            const date = new Date(reminder.remind_at.replace(' ', 'T') + '+03:00');
            const label = dayLabel(date, now);
            const last = result[result.length - 1];
            if (last?.label === label) last.items.push({ reminder, date });
            else result.push({ label, items: [{ reminder, date }] });
        }
        return result;
    }, [reminders, now]);

    if (!reminders.length && !showEmpty) return null;
    const due = reminders.filter(reminder => new Date(reminder.remind_at.replace(' ', 'T') + '+03:00').getTime() < now).length;

    return <section className={'calendar-reminders reminders-v2' + (withClock ? ' has-clock' : '')} aria-label="Reminders" tabIndex={-1}>
        <header className="rmd-head">
            <div>
                <h4><AlarmClock size={18} aria-hidden="true" /> Reminders</h4>
                <p>{reminders.length ? `${reminders.length} upcoming${due ? ` · ${due} due now` : ''}` : "Keep track of what's coming up"}</p>
            </div>
            <span className="rmd-count">{reminders.length}</span>
        </header>
        {error && <div role="alert" className="rmd-error">{error}</div>}

        <div className="rmd-body">
            {withClock && <div className="rmd-clock"><ReminderTrack reminders={reminders} embedded /></div>}

            {reminders.length ? <div className="rmd-list">
                {groups.map(group => <section className="rmd-group" key={group.label} aria-label={group.label}>
                    <h5 className="rmd-day">{group.label}<span>{group.items.length}</span></h5>
                    <ul>
                        {group.items.map(({ reminder, date }) => {
                            const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', hourCycle: 'h23' }).format(date));
                            const clock = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: 'numeric', minute: '2-digit', hour12: true }).format(date).replace(/\s?(am|pm)/i, '');
                            const isDue = date.getTime() < now;
                            const canComplete = (reminder.can_complete ?? (!auth.isClient && reminder.user_id === auth.user.id)) && isDue;
                            return <li key={reminder.id} className={'rmd-row' + (isDue ? ' is-due' : '')}>
                                <time className="rmd-time" dateTime={date.toISOString()}><strong dir="ltr">{clock}</strong><small>{reminderPeriod(hour).label}</small></time>
                                <ReminderImage className="rmd-logo" src={reminder.client_logo} name={reminder.client} />
                                <div className="rmd-text">
                                    <small dir="auto">{reminder.client}{isDue && <em className="rmd-due">Due</em>}</small>
                                    <strong dir="auto" title={reminder.note}>{reminder.note}</strong>
                                </div>
                                <Faces reminder={reminder} />
                                {canComplete && <button type="button" className="rmd-done" disabled={saving !== null} aria-label={`Mark ${reminder.note} done`} onClick={() => { setSaving(reminder.id); setError(''); router.post(`/clients-calendar/calendar/reminders/${reminder.id}/complete`, {}, { preserveScroll: true, onError: () => setError('Could not complete reminder. Please try again.'), onFinish: () => setSaving(null) }); }}><Check size={16} strokeWidth={2.5} aria-hidden="true" /><span>{saving === reminder.id ? 'Saving…' : 'Done'}</span></button>}
                            </li>;
                        })}
                    </ul>
                </section>)}
            </div> : <div className="reminders-empty">No reminders yet. Add one from a day in the calendar.</div>}
        </div>
    </section>;
}
