import Icon from '@/Components/Icon';
import { UnsavedChangesGuard, useDirtyProductionForm } from '@/Components/UnsavedChangesGuard';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { type ProductionClient, type ProductionRow } from './types';
import DatePopover from '@/Components/DatePopover';

interface Props extends PageProps {
    client: ProductionClient & { monthly_reels: number };
    month: string;
    rowCount: number;
    sourceCount: number;
    overrideCount: number | null;
    rows: ProductionRow[];
    allXams: { month: string; position: number; page: number; recording_name: string; recorded_at: string | null; editing: boolean; posted: boolean; cancelled: boolean; archived: boolean; editor_name: string | null }[];
    page: number;
    pageCount: number;
    canFill: boolean;
}

export default function ProductionClientPage() {
    const props = usePage<Props>().props;
    const { client, month, rows, allXams, page, pageCount, canFill, auth } = props;
    const url = `/clients-calendar/production-team/${client.id}`;
    const activeXams = allXams.filter(xam => !xam.archived && !xam.cancelled);
    const pendingXams = activeXams.filter(xam => !xam.editing);
    const pendingMonths = [...new Set(pendingXams.map(xam => xam.recorded_at?.slice(0, 7) ?? ''))].sort((a, b) => a === '' ? 1 : b === '' ? -1 : b.localeCompare(a));
    const rowMonths = [...new Set(rows.map(row => row.recorded_at?.slice(0, 7) ?? ''))].sort((a, b) => a === '' ? 1 : b === '' ? -1 : b.localeCompare(a));
    const monthLabel = (value: string) => value ? new Date(`${value}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'No recording date';
    const renderXams = (xams: Props['allXams']) => <div className="production-client-xam-list">{xams.map(xam => <Link className="production-client-xam-item" key={`${xam.month}-${xam.position}`} href={`${url}?month=${xam.month}&page=${xam.page}#production-row-${xam.position}`} aria-label={`Go to ${xam.recording_name}, plan ${xam.month}, row ${xam.position}`}>
        <strong>{xam.recording_name}</strong><span>{xam.recorded_at ? new Date(`${xam.recorded_at}T12:00:00`).toLocaleDateString() : <span data-ui-copy="copy-97201abdb41d">{"No recording date"}</span>}</span><span><span data-ui-copy="copy-46a137c3308b">Plan </span>{xam.month}<span data-ui-copy="copy-35cb085e3470">· row </span>{xam.position}</span><span className={`production-client-xam-status${!xam.cancelled && !xam.posted && !xam.editing ? ' is-waiting' : ''}`}>{xam.cancelled ? <span data-ui-copy="copy-c64551d6e13a">{"Canceled"}</span> : xam.posted ? <span data-ui-copy="copy-1fc5b3eb6031">{"Posted"}</span> : xam.editing ? <span data-ui-copy="copy-80466be4729b">{"Edited"}</span> : <span data-ui-copy="copy-28fbeca6d70d">{"Waiting for editing"}</span>}</span>
    </Link>)}</div>;
    return <UnsavedChangesGuard><AuthenticatedLayout title="Production Team" data-ui-title="copy-6f82541e382a"><div className="production-client-page">
        <Head title={`${client.name} - Production Team`} />
        <Link className="btn btn-ghost production-back" href={`/clients-calendar/production-team?month=${month}`}>← All production clients</Link>
<header className="production-client-header">
            {client.logo_url ? <img className="production-header-logo" src={client.logo_url} alt={`${client.name} logo`} /> : <div className="production-header-logo production-logo-fallback"><Icon name="film" size={48} /></div>}
            <div className="production-client-heading"><h1>{client.name}</h1>
                {!client.is_active && <span className="badge badge-danger" data-ui-copy="copy-de14805daada">Inactive client</span>}</div>
        </header>
        {auth.isSuperAdmin && <MonthlyPlan key={`${client.id}-${month}-${props.overrideCount}-${props.sourceCount}`} {...props} />}
        <section className="production-needs-editing" aria-labelledby="client-pending-xams-title">
            <div className="production-needs-editing-heading"><div><h2 id="client-pending-xams-title">XAM recordings waiting for editing</h2><p className="batch-task-help">Outstanding recordings grouped by recording month.</p></div><strong>{pendingXams.length}</strong></div>
            {pendingMonths.length === 0 && <p className="batch-task-help">No XAM recordings are waiting for editing.</p>}
            {pendingMonths.map(recordingMonth => <div key={recordingMonth || 'undated'} className="production-client-xam-other">
                <h3>{monthLabel(recordingMonth)}</h3>
                {renderXams(pendingXams.filter(xam => (xam.recorded_at?.slice(0, 7) ?? '') === recordingMonth))}
            </div>)}
        </section>
        <p className="production-tracking-help" data-ui-copy="copy-ade0a0c56feb">Editing and POSTED are production tracking fields only; they do not change calendar task statuses. Dates and times use Asia/Baghdad.</p>
        {!canFill && <p className="production-tracking-help" data-ui-copy="copy-4c526dc0505d">Read-only access. Ask an admin for Fill Production Team Forms permission to edit.</p>}
        {rows.length === 0 && <div className="empty-state"><Icon name="film" size={36} /><h2 className="empty-state-title" data-ui-copy="copy-dd3fe78d92a0">No production rows planned</h2><p className="empty-state-text">{auth.isSuperAdmin ? <span data-ui-copy="copy-1ca3fb893cd5">{"Set the client’s monthly Reels target or enter a monthly override above."}</span> : <span data-ui-copy="copy-cc6d31475826">{"An admin needs to set this client’s monthly Reels target or monthly override."}</span>}</p></div>}
        <div className="production-table">
            <div className="production-table-heading">
                <div className="production-table-header" aria-hidden="true"><span data-ui-copy="copy-419b35251d0f">Date</span><span data-ui-copy="copy-540e82461943">XAM Recording Day</span><span data-ui-copy="copy-114c05529d48">Edited</span><span data-ui-copy="copy-b40bde88256c">Posted</span><span data-ui-copy="copy-7b7029b732ff">Canceled</span></div>
                <span className="production-table-autosave" data-ui-copy="copy-73192086f1bd">Autosave enabled</span>
            </div>
            <div className="production-entry-list">
                {rowMonths.flatMap(recordingMonth => [
                    <h3 className="production-entry-month-heading" key={`heading-${recordingMonth || 'undated'}`}>{monthLabel(recordingMonth)}</h3>,
                    ...rows.filter(row => (row.recorded_at?.slice(0, 7) ?? '') === recordingMonth).map(row => <ProductionEntryForm key={`${client.id}-${month}-${row.position}`} row={row} month={month} clientId={client.id} canFill={canFill} />),
                ])}
            </div>
        </div>
        {pageCount > 1 && <nav className="production-pagination" aria-label="Production rows pages" data-ui-aria-label="copy-bc4df983dc6b">
            {page > 1 && <Link className="btn btn-secondary" href={`${url}?month=${month}&page=${page - 1}`}>Previous rows</Link>}
            <span><span data-ui-copy="copy-543c64288c2f">Page </span>{page}<span data-ui-copy="copy-1c4c305a085c">of </span>{pageCount}</span>
            {page < pageCount && <Link className="btn btn-secondary" href={`${url}?month=${month}&page=${page + 1}`}>Next rows</Link>}
        </nav>}
    </div></AuthenticatedLayout></UnsavedChangesGuard>;
}

function MonthlyPlan({ client, month, overrideCount, rowCount }: Props) {
    const form = useForm({ month, override_count: overrideCount === null ? '' : String(overrideCount), add_count: '1' });
    useDirtyProductionForm('monthly-plan', form.isDirty);
    const save = (event: FormEvent) => {
        event.preventDefault();
        form.transform(data => ({ ...data, override_count: data.override_count === '' ? null : Number(data.override_count) }));
        form.put(`/clients-calendar/production-team/${client.id}/plan`, { preserveScroll: true });
    };
    return <div className="production-plan-controls">
        <div className="production-plan-intro"><strong>Production rows</strong><span>{month} · {rowCount} planned</span></div>
        <div className="production-plan-actions">
            <form onSubmit={event => { event.preventDefault(); form.transform(data => ({ ...data, action: 'set', override_count: data.override_count === '' ? null : Number(data.override_count) })); save(event); }}><input className="production-plan-number" type="number" min={0} max={10000} value={form.data.override_count} placeholder={String(client.monthly_reels)} onChange={e => form.setData('override_count', e.target.value)} aria-label="Set row count" /><button type="submit" className="production-plan-button set" disabled={form.processing}>Set total</button></form>
            <form onSubmit={event => { event.preventDefault(); form.transform(data => ({ ...data, action: 'add', add_count: Number(data.add_count) })); form.put(`/clients-calendar/production-team/${client.id}/plan`, { preserveScroll: true }); }}><input className="production-plan-number" type="number" min={1} max={10000} value={form.data.add_count} onChange={e => form.setData('add_count', e.target.value)} aria-label="Rows to add" /><button type="submit" className="production-plan-button add" disabled={form.processing}><Icon name="plus" size={15} /><span>Add rows</span></button></form>
        </div>
    </div>;
}

function ProductionEntryForm({ row, month, clientId, canFill }: { row: ProductionRow; month: string; clientId: number; canFill: boolean }) {
    const form = useForm({ month, recording_name: row.recording_name, recorded_at: row.recorded_at, editing: row.editing, posted: row.posted, cancelled: row.cancelled, notes: row.notes, version: row.version });
    const disabled = !canFill || row.archived;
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
        <div className="production-entry-heading"><h2><span data-ui-copy="copy-2646455366c5">Row </span>{String(row.position).padStart(2, '0')}</h2>
            <span className={`badge ${row.archived ? 'badge-warning' : row.version > 0 ? 'badge-success' : ''}`}>{row.archived ? <span data-ui-copy="copy-1669dad802a6">{"Archived · outside monthly plan"}</span> : row.version > 0 ? <span data-ui-copy="copy-3219511f6db3">{"Saved"}</span> : <span data-ui-copy="copy-b02e34b8f2ec">{"Not saved yet"}</span>}</span></div>
         {row.editor_name && <span className="production-entry-person" title="Last updated by"><img src={row.editor_avatar || '/clients-calendar/images/user-placeholder.svg'} alt=""/>{row.editor_name}</span>}<div className="production-row-activity">{row.activity?.map((item,index) => <span key={index} className="production-entry-person"><img src="/clients-calendar/images/user-placeholder.svg" alt=""/><span>{item.actor} · {item.fields.map(field => ({recorded_at:'Date',recording_name:'XAM',notes:'Note',editing:'Edited',posted:'Posted',cancelled:'Canceled'}[field] || field)).join(', ')}</span></span>)}</div><fieldset disabled={disabled} className="production-entry-fields">
            <div className="production-entry-reference-fields">
                <label><span className="form-label" data-ui-copy="copy-419b35251d0f">Date</span><DatePopover value={form.data.recorded_at} onChange={value => form.setData('recorded_at', value)} disabled={disabled} beforeOpen={requireName} />
                    {form.errors.recorded_at && <span className="form-error">{form.errors.recorded_at}</span>}</label>
                <label><span className="form-label" data-ui-copy="copy-540e82461943">XAM Recording Day</span><input key={shake} ref={nameRef} type="text" className={`form-input${nameWarning ? ' production-name-warning' : ''}`} maxLength={255} value={form.data.recording_name} onChange={e => { form.setData('recording_name', e.target.value); setNameWarning(!e.target.value.trim() && !!form.data.recorded_at); }} placeholder="Recording day" aria-invalid={nameWarning} data-ui-placeholder="copy-8211e2c6983f" />
                    {nameWarning && <span className="form-error" role="alert">Enter an XAM recording name before selecting a date.</span>}
                    {form.errors.recording_name && <span className="form-error">{form.errors.recording_name}</span>}</label>
            </div>
            <div className="production-entry-status">
                <button type="button" className="production-status-toggle edited" role="checkbox" aria-checked={form.data.editing} aria-label="Edited" onClick={() => form.setData('editing', !form.data.editing)} data-ui-aria-label="copy-2fd9174e1ad1"><Icon name="check" />{form.data.editing && row.editing_at && <small className="production-status-time">{row.editing_at.slice(11, 16)}</small>}</button>
                <button type="button" className="production-status-toggle posted" role="checkbox" aria-checked={form.data.posted} aria-label="Posted" onClick={() => form.setData('posted', !form.data.posted)} data-ui-aria-label="copy-12344b97d376"><Icon name="check" />{form.data.posted && row.posted_at && <small className="production-status-time">{row.posted_at.slice(11, 16)}</small>}</button>
                <button type="button" className="production-status-toggle cancelled" role="checkbox" aria-checked={form.data.cancelled} aria-label="Canceled" onClick={() => form.setData('cancelled', !form.data.cancelled)} data-ui-aria-label="copy-b14fea85d6f2"><Icon name="close" />{form.data.cancelled && row.cancelled_at && <small className="production-status-time">{row.cancelled_at.slice(11, 16)}</small>}</button>
            </div>
        </fieldset>
        {form.errors.version && <p className="form-error" role="alert">{form.errors.version}</p>}
        {row.saved_at && <p className="production-save-meta"><span data-ui-copy="copy-33bdee82e591">Last saved by </span>{row.editor_name || <span data-ui-copy="copy-9a4a0dddef20">{"Deleted user"}</span>} · {row.saved_at}<span data-ui-copy="copy-869845c30188">(Asia/Baghdad)</span></p>}
        {!disabled && <span className="production-autosave-status sr-only" aria-live="polite">{form.processing ? <span data-ui-copy="copy-a58661cd6b54">{"Saving…"}</span> : form.isDirty ? <span data-ui-copy="copy-615f90a28be4">{"Unsaved changes"}</span> : row.version > 0 ? <span data-ui-copy="copy-3219511f6db3">{"Saved"}</span> : ''}</span>}
    </form>;
}
