import Icon from '@/Components/Icon';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { type FormEvent } from 'react';

type Summary = { id: number; name: string; planned: number; saved: number; editing: number; posted: number; unsaved: number; pending: number; archived: number };
type Entry = { id: number; client_id: number; client_name: string; month: string; position: number; recording_name: string | null; recorded_at: string | null; editing: boolean | number; posted: boolean | number; notes: string | null; editor_name: string | null; updated_at: string; archived: boolean | number };
interface Props extends PageProps {
    filters: { month: string; client_id: string | number; status: string };
    clients: { id: number; name: string }[];
    summary: Summary[];
    totals: Omit<Summary, 'id' | 'name'>;
    entries: { data: Entry[]; current_page: number; last_page: number; total: number; prev_page_url: string | null; next_page_url: string | null };
    timezone: string;
}

export default function ProductionTeamReport() {
    const { filters, clients, summary, totals, entries, timezone } = usePage<Props>().props;
    const form = useForm({ month: filters.month, client_id: String(filters.client_id), status: filters.status });
    const submit = (event: FormEvent) => { event.preventDefault(); form.get('/clients-calendar/reports/production-team'); };
    const csv = '/clients-calendar/reports/production-team/export?' + new URLSearchParams({ month: filters.month, client_id: String(filters.client_id), status: filters.status });
    const plannedClients = summary.filter(client => client.planned || client.saved || client.archived);
    return <AuthenticatedLayout title="Production Team Report">
        <Head title="Production Team Report" />

        <header className="report-workspace-header"><div><h1>Production Team</h1><p>Monthly plan progress and saved recording details. Times: {timezone}.</p></div><a className="btn btn-secondary" href={csv}>Export CSV</a></header>
        <form className="card production-report-filters" onSubmit={submit}>
            <label><span className="form-label">Plan month</span><input type="month" className="form-input" required value={form.data.month} onChange={e => form.setData('month', e.target.value)} />{form.errors.month && <span className="form-error">{form.errors.month}</span>}</label>
            <label><span className="form-label">Client</span><select className="form-select" value={form.data.client_id} onChange={e => form.setData('client_id', e.target.value)}><option value="">All clients</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
            <label><span className="form-label">Saved row status</span><select className="form-select" value={form.data.status} onChange={e => form.setData('status', e.target.value)}><option value="all">All active saved rows</option><option value="pending">Not posted</option><option value="editing">Editing checked</option><option value="posted">POSTED checked</option><option value="archived">Archived rows</option></select></label>
            <button className="btn btn-primary" type="submit" disabled={form.processing}>{form.processing ? 'Loading…' : 'Apply filters'}</button>
        </form>
        <div className="production-report-metrics">
            {([['planned', 'Planned rows'], ['saved', 'Saved rows'], ['unsaved', 'Not filled yet'], ['editing', 'Editing checked'], ['posted', 'POSTED checked'], ['pending', 'Not posted yet'], ['archived', 'Archived entries']] as const).map(([key, label]) => <div key={key}><span>{label}</span><strong>{totals[key]}</strong></div>)}
        </div>
        <p className="production-tracking-help">Summary totals use the selected month/client, not the row-status filter. Editing and POSTED can both be checked. Archived rows are excluded from active progress; unsaved planned rows are counted above, not invented in the detail/export list.</p>
        <section className="production-report-section"><h2>Client progress</h2>
            <div className="table-container management-table-desktop"><table><thead><tr><th>Client</th><th>Planned</th><th>Saved</th><th>Editing</th><th>POSTED</th><th>Unfilled</th><th>Archived</th><th>Posting progress</th></tr></thead><tbody>
                {plannedClients.map(client => <tr key={client.id}><td><Link href={`/clients-calendar/production-team/${client.id}?month=${filters.month}`}>{client.name}</Link></td><td>{client.planned}</td><td>{client.saved}</td><td>{client.editing}</td><td>{client.posted}</td><td>{client.unsaved}</td><td>{client.archived}</td><td>{client.planned ? Math.round(client.posted / client.planned * 100) : 0}%</td></tr>)}
            </tbody></table></div>
            <div className="management-mobile-list">{plannedClients.map(client => <article key={client.id} className="card production-report-client"><Link href={`/clients-calendar/production-team/${client.id}?month=${filters.month}`}><h3>{client.name}</h3></Link><div><span>{client.planned} planned · {client.saved} saved</span><span>{client.editing} editing · {client.posted} posted</span><span>{client.unsaved} unfilled · {client.archived} archived</span></div></article>)}</div>
            {plannedClients.length === 0 && <p className="production-tracking-help">No production rows planned for this selection. Set client Reels targets or monthly overrides in Production Team.</p>}
        </section>
        <section className="production-report-section"><header className="production-details-heading"><h2>Recording details</h2><span>{entries.total} saved {entries.total === 1 ? 'entry' : 'entries'} match the filters</span></header>
            <div className="production-report-details">{entries.data.map(entry => <article key={entry.id} className="card production-report-detail">
                <header><Link href={`/clients-calendar/production-team/${entry.client_id}?month=${entry.month}`}><h3>{entry.client_name} · Row {entry.position}</h3></Link><span className={`badge ${entry.archived ? 'badge-warning' : 'badge-success'}`}>{entry.archived ? 'Archived' : 'Active'}</span></header>
                <dl><div><dt>XAM Recording Day</dt><dd>{entry.recording_name || '—'}</dd></div><div><dt>Recording date</dt><dd>{entry.recorded_at?.slice(0, 10) || 'Not selected'}</dd></div><div><dt>Editing</dt><dd><Icon name={entry.editing ? 'check' : 'clock'} /> {entry.editing ? 'Yes' : 'No'}</dd></div><div><dt>POSTED</dt><dd><Icon name={entry.posted ? 'check' : 'clock'} /> {entry.posted ? 'Yes' : 'No'}</dd></div><div className="production-report-note"><dt>Note</dt><dd>{entry.notes || '—'}</dd></div><div className="production-report-note"><dt>Last saved</dt><dd>{entry.editor_name || 'Deleted user'} · {entry.updated_at}</dd></div></dl>
            </article>)}</div>
            {entries.data.length === 0 && <div className="empty-state"><Icon name="clipboard" size={36} /><h3>No saved recordings match</h3><p>Try another month, client, or status.</p></div>}
            {entries.last_page > 1 && <nav className="production-pagination" aria-label="Report detail pages">{entries.prev_page_url && <Link className="btn btn-secondary" href={entries.prev_page_url}>Previous</Link>}<span>Page {entries.current_page} of {entries.last_page}</span>{entries.next_page_url && <Link className="btn btn-secondary" href={entries.next_page_url}>Next</Link>}</nav>}
        </section>
            <nav className="report-section-nav" aria-label="Report sections"><Link className="btn btn-secondary" href="/clients-calendar/reports">Calendar & Tasks</Link><Link className="btn btn-primary" href="/clients-calendar/reports/production-team">Production Team</Link></nav>
    </AuthenticatedLayout>;
}
