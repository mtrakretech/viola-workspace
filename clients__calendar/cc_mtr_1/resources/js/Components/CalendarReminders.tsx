import { useState } from 'react';

export type CalendarReminder = { id: number; note: string; remind_at: string; employee: string; client: string; client_logo: string | null; employee_avatar: string | null };

function ReminderImage({ src, name }: { src: string | null; name: string }) {
    const [failed, setFailed] = useState(false);
    return <div className="reminder-square">{src && !failed ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} /> : <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || '?'}</span>}</div>;
}

export function CalendarReminders({ reminders }: { reminders: CalendarReminder[] }) {
    if (!reminders.length) return null;
    return <section className="calendar-reminders" aria-label="Reminders"><h4>Reminders</h4>{reminders.map(reminder => <div className="calendar-reminder" key={reminder.id}>
        <ReminderImage src={reminder.client_logo} name={reminder.client} />
        <div className="reminder-body"><strong>{reminder.client} · {reminder.employee}</strong>
            <span>{reminder.note}</span>
            <small>{new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(reminder.remind_at.replace(' ', 'T') + '+03:00')).toUpperCase()}</small>
        </div>
        <ReminderImage src={reminder.employee_avatar} name={reminder.employee} />
    </div>)}</section>;
}
