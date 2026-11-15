import CountUp from '@/Components/CountUp';
import ReportNavigation from './ReportNavigation';
import Icon from '@/Components/Icon';
import AvatarSelect from '@/Components/AvatarSelect';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { type FormEvent } from 'react';

type Summary = { id: number; name: string; logo_url: string | null; planned: number; saved: number; editing: number; posted: number; unsaved: number; pending: number; archived: number };
type Entry = { id: number; client_id: number; client_name: string; month: string; position: number; recording_name: string | null; recorded_at: string | null; editing: boolean | number; posted: boolean | number; notes: string | null; editor_name: string | null; updated_at: string; archived: boolean | number };
interface Props extends PageProps {
    filters: { month: string; client_id: string | number; status: string };
    clients: { id: number; name: string; logo_url: string | null }[];
    summary: Summary[];
    totals: Omit<Summary, 'id' | 'name' | 'logo_url'>;
    entries: { data: Entry[]; current_page: number; last_page: number; total: number; prev_page_url: string | null; next_page_url: string | null };
    timezone: string;
}

export default function ProductionTeamReport() {
    const { filters, clients, summary, totals, entries, timezone } = usePage<Props>().props;
    const form = useForm({ month: filters.month, client_id: String(filters.client_id), status: filters.status === 'archived' ? 'all' : filters.status });
    const submit = (event: FormEvent) => { event.preventDefault(); form.get('/clients-calendar/reports/production-team'); };
    const csv = '/clients-calendar/reports/production-team/export?' + new URLSearchParams({ month: filters.month, client_id: String(filters.client_id), status: filters.status === 'archived' ? 'all' : filters.status });
    const logoByClient = new Map(summary.map(client => [client.id, client.logo_url]));
    const plannedClients = summary.filter(client => client.planned || client.saved);
    return <AuthenticatedLayout title="Production Team Report" data-ui-title="copy-fb51062f826a">
        <Head title="Production Team Report" data-ui-title="copy-fb51062f826a" />
            <ReportNavigation current="production" />

        <header className="report-workspace-header"><div><h1 data-ui-copy="copy-f9738f0e2f98">Production Team</h1><p><span data-ui-copy="copy-a6364813c74d">Monthly plan progress and saved recording details. Times: </span>{timezone}.</p></div><a className="btn btn-secondary" href={csv} data-ui-copy="copy-6acfde2ce6ff">Export CSV</a></header>
        <form className="card production-report-filters" onSubmit={submit}>
            <label><span className="form-label" data-ui-copy="copy-8853dff95973">Plan month</span><input type="month" className="form-input" required value={form.data.month} onChange={e => form.setData('month', e.target.value)} />{form.errors.month && <span className="form-error">{form.errors.month}</span>}</label>
            <div className="production-report-filter-field"><span className="form-label">Client</span><AvatarSelect label="All clients" value={form.data.client_id} items={[{ id: 0, name: 'All clients' }, ...clients.map(client => ({ id: client.id, name: client.name, image: client.logo_url }))]} logo onChange={value => form.setData('client_id', value === '0' ? '' : value)} /></div>
            <label><span className="form-label">Status</span><span className="production-report-status-control"><Icon name="layers" size={16} /><select aria-label="Status" className="form-select" value={form.data.status === 'archived' ? 'all' : form.data.status} onChange={e => form.setData('status', e.target.value)}><option value="all">All</option><option value="pending">Unedited</option><option value="editing">Edited</option><option value="posted">Posted</option></select></span></label>
            <button className="btn btn-primary" type="submit" disabled={form.processing}>{form.processing ? <span data-ui-copy="copy-67f7f97c1118">{"Loading…"}</span> : <span data-ui-copy="copy-4af4c9ddb36e">{"Apply filters"}</span>}</button>
        </form>
        <div className="production-report-metrics">
            {([['planned', 'Package'], ['saved', 'Registered XAMs'], ['unsaved', 'Not filled yet'], ['editing', 'Edited'], ['posted', 'Posted'], ['pending', 'Unedited XAMs']] as const).map(([key, label]) => <div key={key}><span>{label}</span><strong><CountUp value={totals[key]} replayOnView /></strong></div>)}
        </div>

        <section className="production-report-section"><h2 data-ui-copy="copy-4b18f1ff0bff">Client progress</h2>
            <div className="table-container management-table-desktop"><table><thead><tr><th>Client</th><th>Package</th><th>Editing</th><th>Posted</th></tr></thead><tbody>
                {plannedClients.map(client => <tr key={client.id}><td><Link className="production-report-client-link" href={'/clients-calendar/production-team/' + client.id + '?month=' + filters.month}>{client.logo_url && <img src={client.logo_url} alt="" />}{client.name}</Link></td><td>{client.planned}</td><td>{client.editing}</td><td>{client.posted}</td></tr>)}
            </tbody></table></div>
            <div className="management-mobile-list">{plannedClients.map(client => <article key={client.id} className="card production-report-client"><Link className="production-report-client-link" href={'/clients-calendar/production-team/' + client.id + '?month=' + filters.month}>{client.logo_url && <img src={client.logo_url} alt="" />}<h3>{client.name}</h3></Link><div><span>Package: {client.planned}</span><span>Editing: {client.editing} · Posted: {client.posted}</span></div></article>)}</div>
            {plannedClients.length === 0 && <p className="production-tracking-help" data-ui-copy="copy-d414408774d4">No production rows planned for this selection. Set client Reels targets or monthly overrides in Production Team.</p>}
        </section>
        <section className="production-report-section"><header className="production-details-heading"><h2 data-ui-copy="copy-ff827f193a6f">Recording details</h2><span>{entries.total}<span data-ui-copy="copy-9c6641b9075e">saved </span>{entries.total === 1 ? <span data-ui-copy="copy-b52d302427ab">{"entry"}</span> : <span data-ui-copy="copy-3806a82a2b31">{"entries"}</span>}<span data-ui-copy="copy-d0fec0a2adc0">match the filters</span></span></header>
            <div className="production-report-details">{entries.data.map(entry => <article key={entry.id} className="card production-report-detail">
                <header><Link href={`/clients-calendar/production-team/${entry.client_id}?month=${entry.month}`}><h3 className="production-report-client-link">{logoByClient.get(entry.client_id) && <img src={logoByClient.get(entry.client_id) || undefined} alt="" />}{entry.client_name}<span data-ui-copy="copy-a9f05e40fe9e">· Row </span>{entry.position}</h3></Link><span className={`badge ${entry.archived ? 'badge-warning' : 'badge-success'}`}>{entry.archived ? <span data-ui-copy="copy-6f4a6b640490">{"Archived"}</span> : <span data-ui-copy="copy-ab8cfdff0633">{"Active"}</span>}</span></header>
                <dl><div><dt data-ui-copy="copy-10a89fa8dd62">XAM Recording Day</dt><dd>{entry.recording_name || '—'}</dd></div><div><dt data-ui-copy="copy-157d96c75ad4">Recording date</dt><dd>{entry.recorded_at?.slice(0, 10) || <span data-ui-copy="copy-f7a17de5a36a">{"Not selected"}</span>}</dd></div><div><dt data-ui-copy="copy-5c8dc94d9d08">Editing</dt><dd><Icon name={entry.editing ? 'check' : 'clock'} /> {entry.editing ? <span data-ui-copy="copy-57248867a95d">{"Yes"}</span> : <span data-ui-copy="copy-0bde71cac2f7">{"No"}</span>}</dd></div><div><dt data-ui-copy="copy-db1b1c3a63f8">POSTED</dt><dd><Icon name={entry.posted ? 'check' : 'clock'} /> {entry.posted ? <span data-ui-copy="copy-57248867a95d">{"Yes"}</span> : <span data-ui-copy="copy-0bde71cac2f7">{"No"}</span>}</dd></div><div className="production-report-note"><dt data-ui-copy="copy-d74b1750ba3a">Note</dt><dd>{entry.notes || '—'}</dd></div><div className="production-report-note"><dt data-ui-copy="copy-de8a817d7438">Last saved</dt><dd>{entry.editor_name || <span data-ui-copy="copy-9ee81a155201">{"Deleted user"}</span>} · {entry.updated_at}</dd></div></dl>
            </article>)}</div>
            {entries.data.length === 0 && <div className="empty-state"><Icon name="clipboard" size={36} /><h3 data-ui-copy="copy-b65b6fee223f">No saved recordings match</h3><p data-ui-copy="copy-007ba823f857">Try another month, client, or status.</p></div>}
            {entries.last_page > 1 && <nav className="production-pagination" aria-label="Report detail pages" data-ui-aria-label="copy-21208b5c0584">{entries.prev_page_url && <Link className="btn btn-secondary" href={entries.prev_page_url}>Previous</Link>}<span><span data-ui-copy="copy-fc356ecb2909">Page </span>{entries.current_page}<span data-ui-copy="copy-c4b498cda3d5">of </span>{entries.last_page}</span>{entries.next_page_url && <Link className="btn btn-secondary" href={entries.next_page_url}>Next</Link>}</nav>}
        </section>
    </AuthenticatedLayout>;
}
