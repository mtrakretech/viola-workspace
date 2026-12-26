import './late-work.css';
import AvatarSelect from '@/Components/AvatarSelect';
import ConfirmModal from '@/Components/ConfirmModal';
import Icon from '@/Components/Icon';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';

type Person = { id: number; name: string; image: string | null };
type Task = { id: number; due: string | null; late: boolean; client: Person | null; name: string; type: string | null; color: string | null; notes: string; people: Person[] };

const EVERYONE = { id: 0, name: 'Everyone' };
const ALL_CLIENTS = { id: 0, name: 'All clients' };
const count = (number: number) => `${number} ${number === 1 ? 'task' : 'tasks'}`;
const asDate = (date: string) => new Date(`${date}T12:00:00`);
const month = (date: string | null) => date ? asDate(date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : 'No date';
const day = (date: string | null) => date ? asDate(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—';
const unique = (people: (Person | null)[]) => [...new Map(people.filter((person): person is Person => !!person).map(person => [person.id, person])).values()].sort((a, b) => a.name.localeCompare(b.name));

function Face({ person, logo = false }: { person: Person; logo?: boolean }) {
    return <span className={logo ? 'late-work-face is-logo' : 'late-work-face'} title={person.name}>
        {person.image ? <img loading="lazy" src={person.image} alt="" onError={event => { event.currentTarget.style.display = 'none'; }} /> : person.name.slice(0, 1)}
    </span>;
}

export default function LateWork({ tasks, employees }: { tasks: Task[]; employees: Person[] }) {
    const [lateOnly, setLateOnly] = useState(true);
    const [person, setPerson] = useState('0');
    const [client, setClient] = useState('0');
    const [picked, setPicked] = useState<Set<number>>(new Set());
    const [asking, setAsking] = useState<'done' | 'give' | null>(null);
    const [to, setTo] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const scope = useMemo(() => tasks.filter(task => task.late || !lateOnly), [tasks, lateOnly]);
    const shown = useMemo(() => scope.filter(task => (person === '0' || task.people.some(item => String(item.id) === person)) && (client === '0' || String(task.client?.id) === client)), [scope, person, client]);
    const months = useMemo(() => [...shown.reduce((groups, task) => groups.set(month(task.due), [...(groups.get(month(task.due)) ?? []), task]), new Map<string, Task[]>())], [shown]);
    // Only what is on screen can be changed: a filter also takes tasks out of the selection.
    const selected = shown.filter(task => picked.has(task.id));
    const from = employees.find(item => String(item.id) === person) ?? unique(tasks.flatMap(task => task.people)).find(item => String(item.id) === person);
    const target = employees.find(item => item.id === to);

    const pick = (list: Task[], on: boolean) => setPicked(current => {
        const next = new Set(current);
        for (const task of list) if (on) next.add(task.id); else next.delete(task.id);
        return next;
    });
    const close = () => { if (!busy) { setAsking(null); setError(''); } };
    const send = (action: 'complete' | 'handover', extra: Record<string, number> = {}) => {
        if (busy) return;
        router.post(`/clients-calendar/reports/late-work/${action}`, { tasks: selected.map(task => task.id), ...extra }, {
            preserveScroll: true, preserveState: true,
            onStart: () => { setBusy(true); setError(''); },
            onSuccess: () => { setPicked(new Set()); setAsking(null); setTo(null); },
            onError: errors => setError(Object.values(errors)[0] ?? 'It was not saved. Try again.'),
            onFinish: () => setBusy(false),
        });
    };
    const box = (list: Task[], label: string) => {
        const chosen = list.filter(task => picked.has(task.id)).length;
        return <input type="checkbox" aria-label={label} checked={list.length > 0 && chosen === list.length} ref={input => { if (input) input.indeterminate = chosen > 0 && chosen < list.length; }} onChange={event => pick(list, event.target.checked)} />;
    };

    return <AuthenticatedLayout chrome={false} title="Late work">
        <Head title="Late work" />
        <div className="late-work">
            <header className="card late-work-header">
                <div className="late-work-title">
                    <Link href="/clients-calendar/reports" className="btn btn-ghost viola-back" aria-label="Back to Reports" title="Back to Reports"><Icon name="back" size={18} /></Link>
                    <div><h1>Late work</h1><p>Tasks that are not marked done. Tick them to finish them or give them to someone else.</p></div>
                </div>
                <div className="late-work-filters">
                    <div className="late-work-switch" role="group" aria-label="Which tasks">
                        <button type="button" aria-pressed={lateOnly} onClick={() => setLateOnly(true)}>Late <b>{tasks.filter(task => task.late).length}</b></button>
                        <button type="button" aria-pressed={!lateOnly} onClick={() => setLateOnly(false)}>All open <b>{tasks.length}</b></button>
                    </div>
                    <AvatarSelect label="Everyone" value={person} onChange={setPerson} items={[EVERYONE, ...unique(tasks.flatMap(task => task.people))]} />
                    <AvatarSelect logo label="All clients" value={client} onChange={setClient} items={[ALL_CLIENTS, ...unique(tasks.map(task => task.client))]} />
                </div>
            </header>

            {shown.length === 0 ? <div className="card late-work-empty"><Icon name="check" size={26} /><p>{scope.length ? 'No tasks for this choice.' : 'Nothing is late.'}</p></div> : <>
                <label className="late-work-all">{box(shown, 'Select all')}<span>Select all {shown.length}</span></label>
                {months.map(([name, list]) => <section key={name} className="card late-work-month" aria-label={name}>
                    <label className="late-work-month-title">{box(list, `Select ${name}`)}<h2>{name}</h2><span>{list.length}</span></label>
                    <ul>{list.map(task => <li key={task.id}><label className="late-work-row" data-picked={picked.has(task.id) || undefined}>
                        <input type="checkbox" checked={picked.has(task.id)} onChange={event => pick([task], event.target.checked)} />
                        <time dateTime={task.due ?? undefined}>{day(task.due)}</time>
                        <Face logo person={task.client ?? { id: 0, name: task.name, image: null }} />
                        <span className="late-work-name"><strong>{task.name}</strong>{task.notes && <small dir="auto">{task.notes}</small>}</span>
                        {task.type && <span className="late-work-type"><i style={{ background: task.color ?? undefined }} />{task.type}</span>}
                        <span className="late-work-people">{task.people.map(item => <Face key={item.id} person={item} />)}<span>{task.people.map(item => item.name).join(', ')}</span></span>
                    </label></li>)}</ul>
                </section>)}
            </>}

            {selected.length > 0 && <div className="late-work-bar" role="region" aria-label="Selected tasks">
                <strong aria-live="polite">{selected.length} selected</strong>
                <button type="button" className="btn btn-ghost" onClick={() => setPicked(new Set())}>Clear</button>
                <button type="button" className="btn btn-secondary" onClick={() => setAsking('give')}><Icon name="user" size={16} /> Give to…</button>
                <button type="button" className="btn btn-primary" onClick={() => setAsking('done')}><Icon name="check" size={16} /> Mark done</button>
            </div>}
        </div>

        <ConfirmModal isOpen={asking === 'done'} type="primary" title={`Mark ${count(selected.length)} done?`} confirmText="Mark done" isProcessing={busy} onConfirm={() => send('complete')} onCancel={close}
            message={<>{error || 'They count as finished in Reports for the people on them. Nobody gets a notification.'}</>} />

        {asking === 'give' && <div className="modal-backdrop" onClick={close}>
            <div className="modal late-work-give" role="dialog" aria-modal="true" aria-label="Give tasks to" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') close(); }}>
                <h3 className="modal-title">Give {count(selected.length)} to</h3>
                <p>{from ? `The new person takes ${from.name}'s place.` : 'The new person takes the place of each task’s owner.'} Others on a task stay. Nobody gets a notification.</p>
                <div className="late-work-staff" role="radiogroup" aria-label="Team member">{employees.filter(item => String(item.id) !== person).map(item => <label key={item.id}>
                    <input type="radio" name="late-work-to" checked={to === item.id} onChange={() => setTo(item.id)} /><Face person={item} /><span>{item.name}</span>
                </label>)}</div>
                {error && <p className="late-work-error" role="alert">{error}</p>}
                <div className="late-work-give-actions">
                    <button type="button" className="btn btn-secondary" onClick={close} disabled={busy}>Cancel</button>
                    <button type="button" className="btn btn-primary" disabled={busy || !target} onClick={() => target && send('handover', { to: target.id, ...(person !== '0' ? { from: Number(person) } : {}) })}>{busy ? 'Moving…' : target ? `Give to ${target.name}` : 'Choose a person'}</button>
                </div>
            </div>
        </div>}
    </AuthenticatedLayout>;
}
