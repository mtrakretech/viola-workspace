import type { RecordingCredit } from './types';
import SatisfyingDeleteModal from '../../../../../../src/components/common/SatisfyingDeleteModal';
import { useProductionMotion } from './useProductionMotion';
import Icon from '@/Components/Icon';
import { UnsavedChangesGuard, useDirtyProductionForm } from '@/Components/UnsavedChangesGuard';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { type ProductionClient, type ProductionRow } from './types';
import DatePopover from '@/Components/DatePopover';
import ProductionRequestFeedback from './ProductionRequestFeedback';

interface Props extends PageProps {
    client: ProductionClient & { monthly_reels: number };
    month: string;
    rowCount: number;
    sourceCount: number;
    overrideCount: number | null;
    extraCount: number;
    rows: ProductionRow[];
    allXams: { month: string; position: number; page: number; recording_name: string; recorded_at: string | null; editing: boolean; posted: boolean; cancelled: boolean; archived: boolean; editor_name: string | null; recorded_by: RecordingCredit | null }[];
    page: number;
    pageCount: number;
    canFill: boolean;
}

export default function ProductionClientPage() {
    useProductionMotion();
    const props = usePage<Props>().props;
    const { client, month, rows, allXams, page, pageCount, canFill, auth, extraCount } = props;
    const [addingExtra, setAddingExtra] = useState(false);
    const [confirmExtra, setConfirmExtra] = useState(false);
    const addExtra = () => { if (addingExtra) return; router.post('/clients-calendar/production-team/' + client.id + '/extra?month=' + month, {}, { preserveScroll: false, onStart: () => setAddingExtra(true), onFinish: () => { setAddingExtra(false); setConfirmExtra(false); } }); };
    const url = `/clients-calendar/production-team/${client.id}`;
    const activeXams = allXams.filter(xam => !xam.archived && !xam.cancelled);
    const progressRef = useRef<HTMLElement>(null);
    const pendingXams = activeXams.filter(xam => !xam.posted && xam.recorded_at && xam.recording_name.trim());
    const [finishedXam, setFinishedXam] = useState<Props['allXams'][number] | null>(null);
    const [scrollRequest, setScrollRequest] = useState(0);
    useEffect(() => {
        if (!scrollRequest || !progressRef.current) return;
        progressRef.current.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }, [scrollRequest, finishedXam]);
    const previousXams = useRef(allXams);
    useEffect(() => {
        const finished = allXams.find(xam => {
            const previous = previousXams.current.find(item => item.month === xam.month && item.position === xam.position);
            return previous && !previous.posted && !previous.cancelled && (xam.posted || xam.cancelled);
        });
        previousXams.current = allXams;
        if (!finished) return;
        setFinishedXam(finished);
        const timer = window.setTimeout(() => setFinishedXam(null), 2000);
        return () => window.clearTimeout(timer);
    }, [allXams]);
    const visibleRows = rows;
    const pendingMonths = [...new Set(pendingXams.map(xam => xam.recorded_at?.slice(0, 7) ?? ''))].sort((a, b) => a === '' ? 1 : b === '' ? -1 : b.localeCompare(a));
    const rowMonths = [...new Set(visibleRows.map(row => row.recorded_at?.slice(0, 7) ?? ''))].sort((a, b) => a === '' ? 1 : b === '' ? -1 : b.localeCompare(a));
    const monthLabel = (value: string) => value ? new Date(`${value}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'No recording date';
    const renderXams = (xams: Props['allXams']) => <div className="production-client-xam-list">{xams.map(xam => <Link className="production-client-xam-item" key={`${xam.month}-${xam.position}`} href={`${url}?month=${xam.month}&page=${xam.page}#production-row-${xam.position}`} aria-label={`Go to ${xam.recording_name}, plan ${xam.month}, row ${xam.position}`}>
        <strong>{xam.recording_name}</strong><span className="production-client-xam-date">{xam.recorded_at ? new Date(`${xam.recorded_at}T12:00:00`).toLocaleDateString() : <span data-ui-copy="copy-97201abdb41d">{"No recording date"}</span>}</span>
    </Link>)}</div>;
    return <UnsavedChangesGuard><AuthenticatedLayout chrome={false} title="Production Team" data-ui-title="copy-6f82541e382a"><div className="production-client-page">
        <Head title={`${client.name} - Production Team`} />
        <ProductionRequestFeedback />
        <div className="production-client-topbar">
            <Link className="btn btn-ghost production-back viola-back" href={`/clients-calendar/production-team?month=${month}`} aria-label="All production clients" title="All production clients"><Icon name="chevron-left" size={20} strokeWidth={1.75} /></Link>
            {canFill && <button type="button" className="viola-back production-extra-add" onClick={() => setConfirmExtra(true)} disabled={addingExtra} aria-label="Add extra video" title="Add extra video"><Icon name="plus" size={20} strokeWidth={1.75} /></button>}
        </div>
<header className="production-client-header">
            {client.logo_url ? <img className="production-header-logo" src={client.logo_url} alt={`${client.name} logo`} /> : <div className="production-header-logo production-logo-fallback"><Icon name="film" size={48} /></div>}
            <div className="production-client-heading"><h1>{client.name}</h1>
                </div>
        </header>
        {(pendingXams.length > 0 || finishedXam) && <section ref={progressRef} className="production-needs-editing" aria-labelledby="client-pending-xams-title">
            <div className="production-needs-editing-heading"><div><h2 id="client-pending-xams-title">Progress</h2></div><strong>{pendingXams.length}</strong></div>
            {pendingMonths.map(recordingMonth => <div key={recordingMonth || 'undated'} className="production-client-xam-other">
                <h3>{monthLabel(recordingMonth)}</h3>
                {pendingXams.filter(xam => (xam.recorded_at?.slice(0, 7) ?? '') === recordingMonth).map(xam => <div key={xam.month + ':' + xam.position}>
                    <XamProgress xam={xam} />{renderXams([xam])}
                </div>)}
            </div>)}
            {finishedXam && <XamProgress xam={finishedXam} />}
        </section>}
        <p className="production-tracking-help" data-ui-copy="copy-ade0a0c56feb">Editing and POSTED are production tracking fields only; they do not change calendar task statuses. Dates and times use Asia/Baghdad.</p>
        {!canFill && <p className="production-tracking-help" data-ui-copy="copy-4c526dc0505d">Read-only access. Ask an admin for Fill Production Team Forms permission to edit.</p>}
        {rows.length === 0 && <div className="empty-state"><Icon name="film" size={36} /><h2 className="empty-state-title" data-ui-copy="copy-dd3fe78d92a0">No production rows planned</h2><p className="empty-state-text">{auth.isSuperAdmin ? <span data-ui-copy="copy-1ca3fb893cd5">{"Set the client’s monthly Reels target or enter a monthly override above."}</span> : <span data-ui-copy="copy-cc6d31475826">{"An admin needs to set this client’s monthly Reels target or monthly override."}</span>}</p></div>}
        <div className="production-table">
            <div className="production-table-heading" aria-hidden="true" />
            <div className="production-entry-list">
                {rowMonths.flatMap(recordingMonth => [
                    <h3 className="production-entry-month-heading" key={`heading-${recordingMonth || 'undated'}`}>{monthLabel(recordingMonth)}</h3>,
                    ...visibleRows.filter(row => (row.recorded_at?.slice(0, 7) ?? '') === recordingMonth).map(row => <ProductionEntryForm key={`${client.id}-${month}-${row.position}`} row={row} month={month} clientId={client.id} canFill={canFill} onProgressSaved={() => setScrollRequest(value => value + 1)} />),
                ])}
            </div>
        </div>
        {pageCount > 1 && <nav className="production-pagination" aria-label="Production rows pages" data-ui-aria-label="copy-bc4df983dc6b">
            {page > 1 && <Link className="btn btn-secondary" href={`${url}?month=${month}&page=${page - 1}`}>Previous rows</Link>}
            <span><span data-ui-copy="copy-543c64288c2f">Page </span>{page}<span data-ui-copy="copy-1c4c305a085c">of </span>{pageCount}</span>
            {page < pageCount && <Link className="btn btn-secondary" href={`${url}?month=${month}&page=${page + 1}`}>Next rows</Link>}
        </nav>}
        {confirmExtra && <div className="modal-backdrop task-completion-backdrop" onClick={() => !addingExtra && setConfirmExtra(false)}>
            <div className="modal task-completion-modal glass-surface production-extra-confirm" role="dialog" aria-modal="true" aria-labelledby="extra-confirm-title" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape' && !addingExtra) setConfirmExtra(false); }}>
                <div className="task-completion-heading"><div className="task-completion-icon"><Icon name="plus" size={18} /></div><div><h3 className="modal-title" id="extra-confirm-title">Add an extra video?</h3><span>{client.name} · {monthLabel(month)}</span></div><button type="button" aria-label="Close" disabled={addingExtra} onClick={() => setConfirmExtra(false)}>×</button></div>
                <p className="production-extra-confirm-text">This adds one new card named Extra video, beyond the {client.monthly_reels}-video package. The package number stays the same; the extra shows in reports.</p>
                <div className="modal-actions">
                    <button type="button" className="btn btn-secondary" disabled={addingExtra} onClick={() => setConfirmExtra(false)}>Cancel</button>
                    <button type="button" autoFocus className="glass-button glass-surface" disabled={addingExtra} onClick={addExtra}><span className="glass-button-text">{addingExtra ? 'Adding…' : 'Add extra video'}</span></button>
                </div>
            </div>
        </div>}
    </div></AuthenticatedLayout></UnsavedChangesGuard>;
}



function XamProgress({ xam }: { xam: Props['allXams'][number] }) {
    const finished = xam.posted || xam.cancelled;
    const stages = [!!xam.recording_name.trim(), !!xam.recorded_at, xam.editing, finished];
    return <ol className={'production-xam-progress' + (finished ? ' is-finished' : '')} aria-label={'XAM progress: ' + xam.recording_name}>
        {(['Xam', 'Registered', 'Edited', xam.cancelled ? 'Canceled' : 'Posted'] as const).map((label, index) => <li key={index} className={stages[index] ? 'is-active' : ''}>
            <span className="production-xam-progress-circle">{index === 0 ? <img src="/clients-calendar/logo.png" alt="" /> : <Icon name={index === 3 && xam.cancelled ? 'close' : (['calendar', 'edit', 'send'] as const)[index - 1]} size={20} />}</span>
            <span>{label}</span><span className="sr-only">{stages[index] ? ' completed' : ' pending'}</span>
        </li>)}
    </ol>;
}

function ProductionActivity({ row }: { row: ProductionRow }) {
    const fields = { recording_name: 'XAM', recorded_at: 'Date', editing: 'Edited', posted: 'Posted', cancelled: 'Canceled' } as const;
    const seen = new Set<string>();
    const people = new Map<string, { actor: string; avatar: string | null; actions: string[] }>();
    for (const item of row.activity || []) {
        const reset = Object.values(item.changes).some(change => change.before && !change.after) && !row.recording_name && !row.recorded_at && !row.editing && !row.posted && !row.cancelled;
        if (reset) {
            const key = item.actor_id ? String(item.actor_id) : 'name:' + item.actor;
            if (!people.has(key)) people.set(key, { actor: item.actor, avatar: item.avatar, actions: ['Reset'] });
            break;
        }
        for (const [field, label] of Object.entries(fields)) {
            const change = item.changes[field];
            if (!change || seen.has(field)) continue;
            seen.add(field);
            if (!change.after) continue;
            const key = item.actor_id ? String(item.actor_id) : 'name:' + item.actor;
            const person = people.get(key) || { actor: item.actor, avatar: item.avatar, actions: [] };
            person.actions.push(label);
            people.set(key, person);
        }
    }
    return people.size > 0 ? <div className="production-row-activity" aria-label="Contributors">{[...people].map(([key, person]) => <span key={key} className="production-entry-person" title={person.actor}><img src={person.avatar || '/clients-calendar/images/user-placeholder.svg'} alt="" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/clients-calendar/images/user-placeholder.svg'; }} /><span><strong>{person.actor}</strong><small>{person.actions.join(' · ')}</small></span></span>)}</div> : null;
}

function ProductionEntryForm({ row, month, clientId, canFill, onProgressSaved }: { row: ProductionRow; month: string; clientId: number; canFill: boolean; onProgressSaved: () => void }) {
    const form = useForm({ month, recording_name: row.recording_name, recorded_at: row.recorded_at, editing: row.editing, posted: row.posted, cancelled: row.cancelled, notes: row.notes, version: row.version });
    const [confirmReset, setConfirmReset] = useState(false);
    const disabled = !canFill || row.can_edit === false || row.archived;
    const [nameWarning, setNameWarning] = useState(false);
    const [shake, setShake] = useState(0);
    const nameRef = useRef<HTMLInputElement>(null);
    const requireName = () => {
        if (form.data.recording_name.trim()) return true;
        setNameWarning(true);
        setShake(value => value + 1);
        return false;
    };
    useEffect(() => { if (shake) nameRef.current?.focus(); }, [shake]);
    useEffect(() => {
        const input = nameRef.current;
        if (!input) return;
        let timer = 0;
        const reveal = () => {
            if (document.activeElement !== input) return;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                input.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
            }, 120);
        };
        input.addEventListener('focus', reveal);
        window.visualViewport?.addEventListener('resize', reveal);
        return () => {
            window.clearTimeout(timer);
            input.removeEventListener('focus', reveal);
            window.visualViewport?.removeEventListener('resize', reveal);
        };
    }, []);
    const shouldScroll = useRef(false);
    const latest = useRef(form.data);
    latest.current = form.data;
    useDirtyProductionForm(`row-${row.position}`, !disabled && form.isDirty);
    useEffect(() => {
        if (disabled || !form.isDirty || form.processing || form.hasErrors || (form.data.recorded_at && !form.data.recording_name.trim())) return;
        const timer = window.setTimeout(() => {
            const submitted = { ...latest.current };
            form.transform(() => submitted);
            form.put(`/clients-calendar/production-team/${clientId}/entries/${row.position}`, {
                preserveScroll: true,
                preserveState: true,
                onSuccess: page => {
                    const saved = (page.props.rows as ProductionRow[]).find(item => item.position === row.position);
                    if (!saved) return;
                    if (shouldScroll.current) { shouldScroll.current = false; onProgressSaved(); }
                    form.setDefaults({ ...submitted, version: saved.version });
                    form.setData({ ...latest.current, version: saved.version });
                },
            });
        }, 650);
        return () => window.clearTimeout(timer);
    }, [form.data.recording_name, form.data.recorded_at, form.data.editing, form.data.posted, form.data.cancelled, form.data.notes, form.processing, form.isDirty, form.hasErrors, disabled]);
    const save = (event: FormEvent) => {
        event.preventDefault();
        // Enter in the text field must not start a competing save. The debounced
        // save above owns the row's version and serializes pending edits.
    };
    return <form id={`production-row-${row.position}`} onSubmit={save} className={`production-entry${row.archived ? ' production-entry-archived' : ''}`} aria-label={`Production row ${row.position}`}>
        <div className="production-entry-heading"><h2>{row.extra ? <span>Extra video </span> : <span data-ui-copy="copy-2646455366c5">Row </span>}{String(row.position).padStart(2, '0')}</h2>
            <span className={`badge ${row.archived ? 'badge-warning' : row.version > 0 ? 'badge-success' : ''}`}>{row.archived ? <span data-ui-copy="copy-1669dad802a6">{"Archived · outside monthly plan"}</span> : row.version > 0 ? <span data-ui-copy="copy-3219511f6db3">{"Saved"}</span> : <span data-ui-copy="copy-b02e34b8f2ec">{"Not saved yet"}</span>}</span></div>
         <div className="production-entry-activity-bar"><ProductionActivity row={row} /><span className={"production-entry-number" + (row.extra ? " is-extra" : "")} aria-label={(row.extra ? "Extra video " : "Video ") + row.position} title={row.extra ? "Extra video" : "Video"}>{row.extra ? "+" : ""}{row.position}</span>{!disabled && <><div className="production-entry-actions"><button type="button" className="production-notify-button production-reset-button" aria-label="Reset this row" title="Reset this row" disabled={form.processing || form.isDirty || (!form.data.recording_name && !form.data.recorded_at && !form.data.editing && !form.data.posted && !form.data.cancelled && !form.data.notes)} onClick={() => setConfirmReset(true)}><Icon name="refresh" size={19} /></button></div></>}</div><fieldset disabled={disabled} className="production-entry-fields">
            <div className="production-entry-reference-fields">
                <label><span className="form-label" data-ui-copy="copy-419b35251d0f">Date</span><DatePopover value={form.data.recorded_at} onChange={value => { if (value && value !== form.data.recorded_at) shouldScroll.current = true; form.setData('recorded_at', value); }} disabled={disabled} beforeOpen={requireName} />
                    {form.errors.recorded_at && <span className="form-error">{form.errors.recorded_at}</span>}</label>
                <label><span className="form-label">Note</span><input key={shake} ref={nameRef} type="text" className={`form-input${nameWarning ? ' production-name-warning' : ''}`} maxLength={255} value={form.data.recording_name} onChange={e => { form.setData('recording_name', e.target.value); setNameWarning(!e.target.value.trim() && !!form.data.recorded_at); }} placeholder="Add Note" aria-invalid={nameWarning} />
                    {nameWarning && <span className="form-error" role="alert">Enter an XAM recording name before selecting a date.</span>}
                    {form.errors.recording_name && <span className="form-error">{form.errors.recording_name}</span>}</label>
            </div>
            <div className="production-entry-status">
                <button type="button" className="production-status-toggle edited" role="checkbox" aria-checked={form.data.editing} aria-label="Edited" onClick={() => { if (!form.data.editing) shouldScroll.current = true; form.setData('editing', !form.data.editing); }}><span data-ui-copy="copy-114c05529d48">Edited</span><Icon name="check" /></button>
                <button type="button" className="production-status-toggle posted" role="checkbox" aria-checked={form.data.posted} aria-label="Posted" onClick={() => { if (!form.data.posted) shouldScroll.current = true; form.setData('posted', !form.data.posted); }}><span data-ui-copy="copy-b40bde88256c">Posted</span><Icon name="check" /></button>
                <button type="button" className="production-status-toggle cancelled" role="checkbox" aria-checked={form.data.cancelled} aria-label="Canceled" onClick={() => { if (!form.data.cancelled) shouldScroll.current = true; form.setData('cancelled', !form.data.cancelled); }}><span data-ui-copy="copy-7b7029b732ff">Canceled</span><Icon name="close" /></button>
            </div>
        </fieldset>
        {form.errors.version && <p className="form-error" role="alert">{form.errors.version}</p>}
        <SatisfyingDeleteModal isOpen={confirmReset} title="Reset this row?" description="This clears the date, content idea, notes, and statuses for everyone. The reset will be recorded under your name." confirmLabel="Reset row" onClose={() => setConfirmReset(false)} onConfirmDelete={() => new Promise<void>((resolve, reject) => {
            const cleared = { ...form.data, recording_name: '', recorded_at: '', editing: false, posted: false, cancelled: false, notes: '' };
            let settled = false;
            const timer = window.setTimeout(() => { if (!settled) { settled = true; form.cancel(); reject(new Error('The server did not confirm the reset. Refresh to check the row.')); } }, 15000);
            form.transform(() => cleared);
            form.put(`/clients-calendar/production-team/${clientId}/entries/${row.position}`, {
                preserveScroll: true, preserveState: true,
                onSuccess: page => {
                    const saved = (page.props.rows as ProductionRow[]).find(item => item.position === row.position);
                    if (!saved) { settled = true; window.clearTimeout(timer); reject(new Error('Could not verify the saved row.')); return; }
                    const next = { ...cleared, version: saved.version };
                    latest.current = next; form.setDefaults(next); form.setData(next);
                    settled = true; window.clearTimeout(timer); resolve();
                },
                onError: errors => { settled = true; window.clearTimeout(timer); reject(new Error(Object.values(errors)[0] || 'Could not reset this row.')); },
                onCancel: () => { if (!settled) { settled = true; window.clearTimeout(timer); reject(new Error('Reset was cancelled.')); } },
                onFinish: () => { form.transform(() => latest.current); if (!settled) { settled = true; window.clearTimeout(timer); reject(new Error('The server did not confirm the reset.')); } },
            });
        })} />
        {row.saved_at && <p className="production-save-meta"><span data-ui-copy="copy-33bdee82e591">Last saved by </span>{row.editor_name || <span data-ui-copy="copy-9a4a0dddef20">{"Deleted user"}</span>} · {row.saved_at}<span data-ui-copy="copy-869845c30188">(Asia/Baghdad)</span></p>}
        {!disabled && <span className="production-autosave-status sr-only" aria-live="polite">{form.processing ? <span data-ui-copy="copy-a58661cd6b54">{"Saving…"}</span> : form.isDirty ? <span data-ui-copy="copy-615f90a28be4">{"Unsaved changes"}</span> : row.version > 0 ? <span data-ui-copy="copy-3219511f6db3">{"Saved"}</span> : ''}</span>}
    </form>;
}
