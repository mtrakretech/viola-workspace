import { reminderPeriod } from '@/lib/reminderPeriods';
import ReminderTrack from './ReminderTrack';
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import ConfirmModal from '@/Components/ConfirmModal';
import { router, usePage } from '@inertiajs/react';
import ReminderForm, { type EditableReminder } from '@/Components/ReminderForm';
import SwipeRow, { type SwipeAction } from '@/Components/SwipeRow';
import { AlarmClock, Check, Pencil, Trash2 } from 'lucide-react';

export type CalendarReminder = { id: number; can_complete?: boolean; can_edit?: boolean; employees?: { id: number; name: string; avatar: string | null }[]; user_id?: number; note: string; remind_at: string; employee: string; client: string; client_logo: string | null; client_primary_color?: string | null; employee_avatar: string | null };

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

type Person = { id: number; name: string; avatar: string | null };

/**
 * Overlapping faces. Hover (mouse) or tap (touch) shows everyone with names.
 * The list is portalled to <body> with fixed positioning so the scrolling
 * reminders list can't clip it, and it flips above when there is no room below.
 */
function Faces({ reminder }: { reminder: CalendarReminder }) {
    const people: Person[] = reminder.employees?.length ? reminder.employees : [{ id: 0, name: reminder.employee, avatar: reminder.employee_avatar }];
    // Phones show 2 faces + count so the client name keeps its room (also with large system fonts).
    const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 560px)').matches);
    useEffect(() => { const query = window.matchMedia('(max-width: 560px)'); const change = () => setPhone(query.matches); query.addEventListener('change', change); return () => query.removeEventListener('change', change); }, []);
    const shown = people.slice(0, phone ? 2 : MAX_FACES);
    const extra = people.length - shown.length;
    const trigger = useRef<HTMLButtonElement>(null);
    const [pos, setPos] = useState<{ top: number; left: number; up: boolean; sheet?: boolean } | null>(null);
    const hoverTimer = useRef<number | undefined>(undefined);
    // Opened by a click or tap: it stays until dismissed and the page behind stands still.
    // Opened by hover: it goes away with the mouse, and only scrolling over the list is kept in.
    const [pinned, setPinned] = useState(false);

    const open = useCallback(() => {
        const box = trigger.current?.getBoundingClientRect();
        if (!box) return;
        // Phones and touch screens: a centred card over a dimmed page, never cut off.
        if (window.innerWidth < 640 || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) { setPos({ top: 0, left: 0, up: false, sheet: true }); return; }
        const width = Math.min(260, window.innerWidth - 24);
        const listHeight = Math.min(people.length * 44 + 52, 320);
        const up = box.bottom + listHeight + 12 > window.innerHeight && box.top > listHeight + 12;
        const left = Math.max(12, Math.min(box.right - width, window.innerWidth - width - 12));
        setPos({ top: up ? box.top - 8 : box.bottom + 8, left, up });
    }, [people.length]);
    const close = useCallback(() => { setPos(null); setPinned(false); }, []);

    useEffect(() => {
        if (!pos) return;
        const outside = (event: PointerEvent) => { const t = event.target as Node; if (!trigger.current?.contains(t) && !document.getElementById(`rmd-people-${reminder.id}`)?.contains(t)) close(); };
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { close(); trigger.current?.focus(); } };
        window.addEventListener('pointerdown', outside, true);
        window.addEventListener('keydown', key);
        // Scrolling inside the list must not close it; scrolling the page moves it with its
        // button, and it only closes once the button has left the screen.
        const follow = (event: Event) => {
            if (pos.sheet || document.getElementById(`rmd-people-${reminder.id}`)?.contains(event.target as Node)) return;
            const box = trigger.current?.getBoundingClientRect();
            if (!box || box.bottom < 0 || box.top > window.innerHeight) close(); else open();
        };
        window.addEventListener('scroll', follow, true);
        window.addEventListener('resize', follow);
        return () => { window.removeEventListener('pointerdown', outside, true); window.removeEventListener('keydown', key); window.removeEventListener('scroll', follow, true); window.removeEventListener('resize', follow); };
    }, [pos, close, open, reminder.id]);

    // overscroll-behavior does nothing when the list is short enough to fit, so the scroll
    // would pass through to the page. Only movement the list itself can use is let through.
    const isOpen = Boolean(pos);
    useEffect(() => {
        if (!isOpen) return;
        let lastY = 0;
        const keepIn = (event: Event, delta: number) => {
            const list = document.getElementById(`rmd-people-${reminder.id}`);
            const target = event.target as Element;
            const inside = Boolean(list?.contains(target));
            if (!inside && !pinned) return;
            for (let el: Element | null = inside ? target : null; el; el = el === list ? null : el.parentElement) {
                const room = el.scrollHeight - el.clientHeight;
                if (room > 1 && /auto|scroll/.test(getComputedStyle(el).overflowY) && (delta < 0 ? el.scrollTop > 0 : el.scrollTop < room - 1)) return;
            }
            if (event.cancelable) event.preventDefault();
        };
        const wheel = (event: WheelEvent) => { if (!event.ctrlKey) keepIn(event, event.deltaY); };
        const start = (event: TouchEvent) => { lastY = event.touches[0].clientY; };
        const move = (event: TouchEvent) => {
            if (event.touches.length > 1) return;
            const y = event.touches[0].clientY;
            keepIn(event, lastY - y);
            lastY = y;
        };
        const options = { capture: true, passive: false };
        window.addEventListener('wheel', wheel, options);
        window.addEventListener('touchstart', start, { capture: true, passive: true });
        window.addEventListener('touchmove', move, options);
        return () => { window.removeEventListener('wheel', wheel, true); window.removeEventListener('touchstart', start, true); window.removeEventListener('touchmove', move, true); };
    }, [isOpen, pinned, reminder.id]);

    const hoverCapable = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const names = people.map(person => person.name).join(', ');

    return <>
        <button type="button" ref={trigger} className="rmd-faces" aria-label={`Assigned to ${names}. Show all`} aria-expanded={Boolean(pos)} aria-controls={`rmd-people-${reminder.id}`}
            onClick={() => { if (pos && pinned) close(); else { window.clearTimeout(hoverTimer.current); open(); setPinned(true); } }}
            onMouseEnter={() => { if (hoverCapable()) { window.clearTimeout(hoverTimer.current); open(); } }}
            onMouseLeave={() => { if (!pinned && hoverCapable()) hoverTimer.current = window.setTimeout(close, 400); }}>
            {shown.map(person => <ReminderImage key={person.id || person.name} className="rmd-face" src={person.avatar} name={person.name} />)}
            {extra > 0 && <span className="rmd-face rmd-face-more">+{extra}</span>}
        </button>
        {pos && createPortal(<>{pos.sheet && <div className="rmd-people-backdrop" onClick={close} />}<div id={`rmd-people-${reminder.id}`} role="dialog" aria-label="Assigned people" className={'rmd-people' + (pos.up ? ' is-up' : '') + (pos.sheet ? ' is-sheet' : '')} style={pos.sheet ? undefined : { top: pos.top, left: pos.left }}
            onMouseEnter={() => window.clearTimeout(hoverTimer.current)} onMouseLeave={() => { if (!pinned && hoverCapable()) hoverTimer.current = window.setTimeout(close, 400); }}>
            <p>{people.length === 1 ? 'Assigned to' : `${people.length} people assigned`}</p>
            <ul>{people.map(person => <li key={person.id || person.name}><ReminderImage className="rmd-face" src={person.avatar} name={person.name} /><span dir="auto">{person.name}</span></li>)}</ul>
            {pos.sheet && <button type="button" className="rmd-people-close" onClick={close}>Close</button>}
        </div></>, document.body)}
    </>;
}

/** Says exactly whose reminder is closed: your own part, or (super admin) everyone's. */
function doneEffect(reminder: CalendarReminder, me: number) {
    const people = reminder.employees?.length ? reminder.employees : [{ id: reminder.user_id, name: reminder.employee }];
    if (reminder.user_id !== me) return <>You are finishing this for <bdi>{people.map(person => person.name).join(', ')}</bdi>. It can't be undone.</>;
    return people.length > 1 ? "Only your part is marked done; it stays for the others. It can't be undone." : "It leaves the list and can't be undone.";
}

export function CalendarReminders({ reminders, showEmpty = false, canDelete = false, withClock = false }: { reminders: CalendarReminder[]; showEmpty?: boolean; canDelete?: boolean; withClock?: boolean }) {
    void canDelete;
    const { auth } = usePage<any>().props;
    const [saving, setSaving] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [confirming, setConfirming] = useState<CalendarReminder | null>(null);
    const [editing, setEditing] = useState<Omit<React.ComponentProps<typeof ReminderForm>, 'onClose' | 'reminder'> & { reminder: EditableReminder } | null>(null);
    const [deleting, setDeleting] = useState<CalendarReminder | null>(null);
    const [opening, setOpening] = useState<number | null>(null);
    const edit = async (id: number) => {
        setOpening(id); setError('');
        try {
            const response = await fetch(`/clients-calendar/calendar/reminders/${id}`, { headers: { Accept: 'application/json' } });
            if (!response.ok) throw new Error();
            const { can_assign: canAssign, ...data } = await response.json();
            setEditing({ ...data, canAssign });
        } catch { setError('Could not open this reminder. Please try again.'); }
        finally { setOpening(null); }
    };
    // Only decides which reminders are due; re-rendering the list every second was wasted work.
    const [now, setNow] = useState(Date.now());
    useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);
    useEffect(() => {
        const refresh = () => { if (!document.hidden && document.documentElement.dataset.workspaceActive !== 'false') router.reload({ only: ['calendarReminders', 'reminderTaskIds', 'taskReminderTimes'] }); };
        const timer = window.setInterval(refresh, 60000);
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

    if (!reminders.length && !showEmpty && !editing) return null;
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
                            const mayComplete = reminder.can_complete ?? (!auth.isClient && reminder.user_id === auth.user.id);
                            const canComplete = mayComplete && isDue;
                            const actions: SwipeAction[] = [];
                            if (mayComplete) actions.push({ key: 'done', icon: Check, label: isDue ? 'Done' : `At ${clock}`, title: isDue ? `Mark ${reminder.note} done` : `${reminder.note} can be marked done from ${clock}`, disabled: !isDue || saving !== null, run: () => setConfirming(reminder) });
                            if (reminder.can_edit) actions.push(
                                { key: 'edit', icon: Pencil, label: 'Edit', title: `Edit ${reminder.note}`, disabled: opening !== null, run: () => void edit(reminder.id) },
                                { key: 'delete', icon: Trash2, label: 'Delete', title: `Delete ${reminder.note}`, disabled: saving !== null, run: () => setDeleting(reminder) },
                            );
                            return <SwipeRow key={reminder.id} id={reminder.id} actions={actions} className={'rmd-row' + (isDue ? ' is-due' : '')}>
                                <time className="rmd-time" dateTime={date.toISOString()}><strong dir="ltr">{clock}</strong><small>{reminderPeriod(hour).label}</small></time>
                                <ReminderImage className="rmd-logo" src={reminder.client_logo} name={reminder.client} />
                                <div className="rmd-text">
                                    <small dir="auto"><span className="rmd-client" title={reminder.client}>{reminder.client}</span>{isDue && <em className="rmd-due">Due</em>}</small>
                                    <strong dir="auto" title={reminder.note}>{reminder.note}</strong>
                                </div>
                                <Faces reminder={reminder} />
                                {/* Computers and tablets; phones slide the row instead. */}
                                {(reminder.can_edit || canComplete) && <div className="rmd-buttons">
                                    {reminder.can_edit && <button type="button" className="rmd-edit" title="Edit reminder" disabled={opening !== null} aria-busy={opening === reminder.id} aria-label={`Edit ${reminder.note}`} onClick={() => edit(reminder.id)}><Pencil size={16} aria-hidden="true" /></button>}
                                    {reminder.can_edit && <button type="button" className="rmd-edit is-delete" title="Delete reminder" disabled={saving !== null} aria-label={`Delete ${reminder.note}`} onClick={() => setDeleting(reminder)}><Trash2 size={16} aria-hidden="true" /></button>}
                                    {canComplete && <button type="button" className="rmd-done" disabled={saving !== null} aria-label={`Mark ${reminder.note} done`} onClick={() => setConfirming(reminder)}><Check size={16} strokeWidth={2.5} aria-hidden="true" /><span>{saving === reminder.id ? 'Saving…' : 'Done'}</span></button>}
                                </div>}
                            </SwipeRow>;
                        })}
                    </ul>
                </section>)}
            </div> : <div className="reminders-empty">No reminders yet. Add one from a day in the calendar.</div>}
        </div>
        <ConfirmModal
            isOpen={deleting !== null}
            type="danger"
            title="Delete this reminder?"
            message={deleting ? <span><strong dir="auto">{deleting.client}</strong> · <span dir="auto">{deleting.note}</span><br />{(deleting.employees?.length ?? 1) > 1 ? `It is deleted for all ${deleting.employees!.length} people. It can't be undone.` : "It can't be undone."}</span> : ''}
            confirmText="Delete"
            isProcessing={saving !== null}
            onCancel={() => setDeleting(null)}
            onConfirm={() => {
                const reminder = deleting;
                if (!reminder) return;
                setSaving(reminder.id); setError('');
                router.delete(`/clients-calendar/calendar/reminders/${reminder.id}`, { preserveScroll: true, onError: () => setError('Could not delete this reminder. Please try again.'), onFinish: () => { setSaving(null); setDeleting(null); } });
            }}
        />
        {editing && <ReminderForm {...editing} onClose={() => setEditing(null)} />}
        <ConfirmModal
            isOpen={confirming !== null}
            type="primary"
            title="Mark this reminder done?"
            message={confirming ? <span><strong dir="auto">{confirming.client}</strong> · <span dir="auto">{confirming.note}</span><br />{doneEffect(confirming, auth.user.id)}</span> : ''}
            confirmText="Mark done"
            isProcessing={saving !== null}
            onCancel={() => setConfirming(null)}
            onConfirm={() => {
                const reminder = confirming;
                if (!reminder) return;
                setSaving(reminder.id); setError('');
                router.post(`/clients-calendar/calendar/reminders/${reminder.id}/complete`, {}, { preserveScroll: true, onError: () => setError('Could not complete reminder. Please try again.'), onFinish: () => { setSaving(null); setConfirming(null); } });
            }}
        />
    </section>;
}
