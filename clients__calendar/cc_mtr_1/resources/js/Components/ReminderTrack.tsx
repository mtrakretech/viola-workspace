import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AlarmClock } from 'lucide-react';
import type { CalendarReminder } from './CalendarReminders';

function Logo({ reminder }: { reminder: CalendarReminder }) {
    const [failed, setFailed] = useState(false);
    return reminder.client_logo && !failed ? <img src={reminder.client_logo} alt="" onError={() => setFailed(true)} /> : <span>{reminder.client.slice(0, 2).toUpperCase()}</span>;
}

export default function ReminderTrack({ reminders, embedded = false }: { reminders: CalendarReminder[]; embedded?: boolean }) {
    const root = useRef<HTMLElement>(null);
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const update = () => setNow(new Date());
        const timer = window.setInterval(update, 1000);
        document.addEventListener('visibilitychange', update);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', update);
        };
    }, []);
    const currentTime = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Baghdad', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true,
    }).format(now);
    const [arrived, setArrived] = useState(false);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const visibleReminders = reminders;
    const selected = visibleReminders.find(item => item.id === selectedId) || visibleReminders[0];
    useEffect(() => {
        if (!root.current) return;
        if (!('IntersectionObserver' in window)) { setArrived(true); return; }
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) { setArrived(true); observer.disconnect(); }
        }, { threshold: .15 });
        observer.observe(root.current.querySelector('.reminder-track-stage') || root.current);
        return () => observer.disconnect();
    }, []);
    const clockPosition = (value: string) => {
        const date = new Date(value.replace(' ', 'T') + '+03:00');
        const parts = new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Baghdad', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(date);
        const hour = Number(parts.find(part => part.type === 'hour')?.value || 0);
        const minute = Number(parts.find(part => part.type === 'minute')?.value || 0);
        // Place 12 at the top and position reminders on a twelve-hour dial.
        const target = (((hour % 12) * 60 + minute) / 720 * 100 - 25 + 100) % 100;
        return `${target < 58.333333 ? target + 100 : target}%`;
    };
    const formatDate = (value: string) => new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Baghdad', day:'numeric', month:'long' }).format(new Date(value.replace(' ', 'T') + '+03:00'));
    const formatTime = (value: string) => new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Baghdad', hour:'2-digit', minute:'2-digit', hour12:false }).format(new Date(value.replace(' ', 'T') + '+03:00'));
    const reminderList = (items: CalendarReminder[]) => <div className="reminder-track-legend reminder-track-bottom" aria-label="Reminders">{items.map(item => <button type="button" key={item.id} aria-pressed={selected?.id === item.id} onClick={() => setSelectedId(item.id)}><Logo reminder={item} /><span><strong>{item.client}</strong><small>#{item.id} · {formatDate(item.remind_at)} · {formatTime(item.remind_at)}</small><small>{item.employee}</small></span></button>)}</div>;
    return <section ref={root} className={'reminder-track-card' + (embedded ? ' is-embedded' : '') + (arrived ? ' has-arrived' : '')} aria-label="12-hour reminder track">
        {!embedded && <header><div><h2>Reminder track</h2><p>Your clients’ upcoming reminders</p></div><span><AlarmClock size={16} /> {reminders.length} reminders</span></header>}
        <div className="reminder-track-layout">
        <div className="reminder-track-stage">
            <svg className="reminder-track-road" viewBox="0 0 600 600" aria-hidden="true">
                <circle className="reminder-track-road-edge" cx="300" cy="300" r="250" />
                <circle className="reminder-track-road-lane" cx="300" cy="300" r="250" />
                <circle className="reminder-clock-lane" cx="300" cy="300" r="250" />
                {Array.from({ length: 12 }, (_, index) => {
                    const angle = index * Math.PI / 6 - Math.PI / 2;
                    const point = (radius: number) => ({ x:300 + Math.cos(angle)*radius, y:300 + Math.sin(angle)*radius });
                    const start = point(235), end = point(265), label = point(199);
                    return <g key={index}><line className="reminder-track-tick" x1={start.x} y1={start.y} x2={end.x} y2={end.y} /><text className="reminder-clock-hour" x={label.x} y={label.y} textAnchor="middle" dominantBaseline="central">{index === 0 ? 12 : index}</text></g>;
                })}
                <text x="300" y="300" textAnchor="middle" dominantBaseline="central" fill="currentColor" style={{ fontSize: 30, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{currentTime}</text>
            </svg>
            {visibleReminders.map((item, index) => <div key={item.id} className="reminder-track-marker" style={{'--client-outline': /^#[0-9a-f]{6}$/i.test(item.client_primary_color || '') ? item.client_primary_color : '#777d86', '--track-position': clockPosition(item.remind_at),offsetPath: 'circle(' + Math.max(12, 41.6667 - visibleReminders.slice(0, index).filter(other => clockPosition(other.remind_at) === clockPosition(item.remind_at)).length * 9) + '% at 50% 50%)', '--track-delay':`${index * 90}ms`} as CSSProperties} role="img" aria-label={item.client}><Logo reminder={item} /></div>)}
        </div>
        </div>
        {!embedded && reminderList(visibleReminders)}

    </section>;
}
