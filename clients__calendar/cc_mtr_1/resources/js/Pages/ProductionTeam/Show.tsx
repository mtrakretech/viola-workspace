import Icon from '@/Components/Icon';
import { UnsavedChangesGuard, useDirtyProductionForm } from '@/Components/UnsavedChangesGuard';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useEffect, useRef } from 'react';
import { type ProductionClient, type ProductionRow } from './types';
import DatePopover from '@/Components/DatePopover';

interface Props extends PageProps {
    client: ProductionClient & { monthly_reels: number };
    month: string;
    rowCount: number;
    sourceCount: number;
    overrideCount: number | null;
    rows: ProductionRow[];
    allXams: { month: string; position: number; page: number; recording_name: string; recorded_at: string | null; editing: boolean; posted: boolean; cancelled: boolean; editor_name: string | null }[];
    page: number;
    pageCount: number;
    canFill: boolean;
}

export default function ProductionClientPage() {
    const props = usePage<Props>().props;
    const { client, month, rows, allXams, page, pageCount, canFill, auth } = props;
    const url = `/clients-calendar/production-team/${client.id}`;
    const postedXams = allXams.filter(xam => xam.posted && !xam.cancelled);
    const otherXams = allXams.filter(xam => !xam.posted || xam.cancelled);
    const renderXams = (xams: Props['allXams']) => <div className="production-client-xam-list">{xams.map(xam => <Link className="production-client-xam-item" key={`${xam.month}-${xam.position}`} href={`${url}?month=${xam.month}&page=${xam.page}#production-row-${xam.position}`} aria-label={`Go to ${xam.recording_name}, plan ${xam.month}, row ${xam.position}`}>
        <strong>{xam.recording_name}</strong><span>{xam.recorded_at ? new Date(`${xam.recorded_at}T12:00:00`).toLocaleDateString() : 'No recording date'}</span><span>Plan {xam.month} · row {xam.position}</span><span className={`production-client-xam-status${!xam.cancelled && !xam.posted && !xam.editing ? ' is-waiting' : ''}`}>{xam.cancelled ? 'Canceled' : xam.posted ? 'Posted' : xam.editing ? 'Edited' : 'Waiting for editing'}</span>
    </Link>)}</div>;
    return <UnsavedChangesGuard><AuthenticatedLayout title="Production Team"><div className="production-client-page">
        <Head title={`${client.name} - Production Team`} />
        <Link className="btn btn-ghost production-back" href={`/clients-calendar/production-team?month=${month}`}>← All production clients</Link>
        <header className="production-client-header">
            {client.logo_url ? <img className="production-header-logo" src={client.logo_url} alt={`${client.name} logo`} /> : <div className="production-header-logo production-logo-fallback"><Icon name="film" size={48} /></div>}
            <div className="production-client-heading"><h1>{client.name}</h1>
                {!client.is_active && <span className="badge badge-danger">Inactive client</span>}</div>
        </header>
        {auth.isSuperAdmin && <MonthlyPlan key={`${client.id}-${month}-${props.overrideCount}-${props.sourceCount}`} {...props} />}
        <section className="card production-client-xam-history" aria-labelledby="production-client-xam-history-title">
            <div className="production-needs-editing-heading"><div><h2 id="production-client-xam-history-title">All XAM recordings</h2><p className="batch-task-help">Every saved XAM for this client, across all plan months. This history is not filtered by the selected tracker month.</p></div><strong>{allXams.length}</strong></div>
            {!allXams.length && <p className="batch-task-help">No XAM recordings saved yet.</p>}
            {postedXams.length > 0 && <details className="production-client-xam-posted" open={postedXams.length <= 3}>
                <summary><span>Posted recordings</span><span className="production-client-xam-posted-count">{postedXams.length}</span><span className="production-client-xam-posted-hint">{postedXams.length > 3 ? 'Tap to view' : 'Tap to hide'}</span></summary>
                {renderXams(postedXams)}
            </details>}
            {otherXams.length > 0 && <section className="production-client-xam-other" aria-label="Other XAM recordings">{renderXams(otherXams)}</section>}
        </section>
        <p className="production-tracking-help">Editing and POSTED are production tracking fields only; they do not change calendar task statuses. Dates and times use Asia/Baghdad.</p>
        {!canFill && <p className="production-tracking-help">Read-only access. Ask an admin for Fill Production Team Forms permission to edit.</p>}
        {rows.length === 0 && <div className="empty-state"><Icon name="film" size={36} /><h2 className="empty-state-title">No production rows planned</h2><p className="empty-state-text">{auth.isSuperAdmin ? 'Set the client’s monthly Reels target or enter a monthly override above.' : 'An admin needs to set this client’s monthly Reels target or monthly override.'}</p></div>}
        <div className="production-table">
            <div className="production-table-heading">
                <div className="production-table-header" aria-hidden="true"><span>Date</span><span>XAM Recording Day</span><span>Edited</span><span>Posted</span><span>Canceled</span></div>
                <span className="production-table-autosave">Autosave enabled</span>
            </div>
            <div className="production-entry-list">
                {rows.map(row => <ProductionEntryForm key={`${client.id}-${month}-${row.position}`} row={row} month={month} clientId={client.id} canFill={canFill} />)}
            </div>
        </div>
        {pageCount > 1 && <nav className="production-pagination" aria-label="Production rows pages">
            {page > 1 && <Link className="btn btn-secondary" href={`${url}?month=${month}&page=${page - 1}`}>Previous rows</Link>}
            <span>Page {page} of {pageCount}</span>
            {page < pageCount && <Link className="btn btn-secondary" href={`${url}?month=${month}&page=${page + 1}`}>Next rows</Link>}
        </nav>}
    </div></AuthenticatedLayout></UnsavedChangesGuard>;
}

function MonthlyPlan({ client, month, overrideCount, sourceCount }: Props) {
    const form = useForm({ month, override_count: overrideCount === null ? '' : String(overrideCount), add_count: '1' });
    useDirtyProductionForm('monthly-plan', form.isDirty);
    const save = (event: FormEvent) => {
        event.preventDefault();
        form.transform(data => ({ ...data, override_count: data.override_count === '' ? null : Number(data.override_count) }));
        form.put(`/clients-calendar/production-team/${client.id}/plan`, { preserveScroll: true });
    };
    return <div className="production-plan-controls">
        <form onSubmit={event => { event.preventDefault(); form.transform(data => ({ ...data, action: 'set', override_count: data.override_count === '' ? null : Number(data.override_count) })); save(event); }}><input className="production-plan-number" type="number" min={0} max={10000} value={form.data.override_count} placeholder={String(client.monthly_reels)} onChange={e => form.setData('override_count', e.target.value)} aria-label="Set row count" /><button type="submit" className="production-plan-button set" disabled={form.processing}>Set rows</button></form>
        <form onSubmit={event => { event.preventDefault(); form.transform(data => ({ ...data, action: 'add', add_count: Number(data.add_count) })); form.put(`/clients-calendar/production-team/${client.id}/plan`, { preserveScroll: true }); }}><input className="production-plan-number" type="number" min={1} max={10000} value={form.data.add_count} onChange={e => form.setData('add_count', e.target.value)} aria-label="Rows to add" /><button type="submit" className="production-plan-button add" disabled={form.processing}><Icon name="plus" size={15} /> Add rows</button></form>
    </div>;
}

function ProductionEntryForm({ row, month, clientId, canFill }: { row: ProductionRow; month: string; clientId: number; canFill: boolean }) {
    const form = useForm({ month, recording_name: row.recording_name, recorded_at: row.recorded_at, editing: row.editing, posted: row.posted, cancelled: row.cancelled, notes: row.notes, version: row.version });
    const disabled = !canFill || row.archived;
    const latest = useRef(form.data);
    latest.current = form.data;
    useDirtyProductionForm(`row-${row.position}`, !disabled && form.isDirty);
    useEffect(() => {
        if (disabled || !form.isDirty || form.processing || form.hasErrors) return;
        const timer = window.setTimeout(() => {
            const submitted = { ...latest.current };
            form.transform(() => submitted);
            form.put(`/clients-calendar/production-team/${clientId}/entries/${row.position}`, {
                preserveScroll: true,
                preserveState: true,
                onSuccess: page => {
                    const saved = (page.props.rows as ProductionRow[]).find(item => item.position === row.position);
                    if (!saved) return;
                    form.setDefaults({ ...submitted, version: saved.version });
                    form.setData({ ...latest.current, version: saved.version });
                },
            });
        }, 650);
        return () => window.clearTimeout(timer);
    }, [form.data.recording_name, form.data.recorded_at, form.data.editing, form.data.posted, form.data.cancelled, form.processing, form.isDirty, form.hasErrors, disabled]);
    const save = (event: FormEvent) => {
        event.preventDefault();
        // Enter in the text field must not start a competing save. The debounced
        // save above owns the row's version and serializes pending edits.
    };
    return <form id={`production-row-${row.position}`} onSubmit={save} className={`production-entry${row.archived ? ' production-entry-archived' : ''}`} aria-label={`Production row ${row.position}`}>
        <div className="production-entry-heading"><h2>Row {String(row.position).padStart(2, '0')}</h2>
            <span className={`badge ${row.archived ? 'badge-warning' : row.version > 0 ? 'badge-success' : ''}`}>{row.archived ? 'Archived · outside monthly plan' : row.version > 0 ? 'Saved' : 'Not saved yet'}</span></div>
        <fieldset disabled={disabled} className="production-entry-fields">
            <div className="production-entry-reference-fields">
                <label><span className="form-label">Date</span><DatePopover value={form.data.recorded_at} onChange={value => form.setData('recorded_at', value)} disabled={disabled} />
                    {form.errors.recorded_at && <span className="form-error">{form.errors.recorded_at}</span>}</label>
                <label><span className="form-label">XAM Recording Day</span><input type="text" className="form-input" maxLength={255} value={form.data.recording_name} onChange={e => form.setData('recording_name', e.target.value)} placeholder="Recording day" />
                    {form.errors.recording_name && <span className="form-error">{form.errors.recording_name}</span>}</label>
            </div>
            <div className="production-entry-status">
                <button type="button" className="production-status-toggle edited" role="checkbox" aria-checked={form.data.editing} aria-label="Edited" onClick={() => form.setData('editing', !form.data.editing)}><Icon name="check" />{form.data.editing && row.editing_at && <small className="production-status-time">{row.editing_at.slice(11, 16)}</small>}</button>
                <button type="button" className="production-status-toggle posted" role="checkbox" aria-checked={form.data.posted} aria-label="Posted" onClick={() => form.setData('posted', !form.data.posted)}><Icon name="check" />{form.data.posted && row.posted_at && <small className="production-status-time">{row.posted_at.slice(11, 16)}</small>}</button>
                <button type="button" className="production-status-toggle cancelled" role="checkbox" aria-checked={form.data.cancelled} aria-label="Canceled" onClick={() => form.setData('cancelled', !form.data.cancelled)}><Icon name="close" />{form.data.cancelled && row.cancelled_at && <small className="production-status-time">{row.cancelled_at.slice(11, 16)}</small>}</button>
            </div>
        </fieldset>
        {form.errors.version && <p className="form-error" role="alert">{form.errors.version}</p>}
        {row.saved_at && <p className="production-save-meta">Last saved by {row.editor_name || 'Deleted user'} · {row.saved_at} (Asia/Baghdad)</p>}
        {!disabled && <span className="production-autosave-status sr-only" aria-live="polite">{form.processing ? 'Saving…' : form.isDirty ? 'Unsaved changes' : row.version > 0 ? 'Saved' : ''}</span>}
    </form>;
}
