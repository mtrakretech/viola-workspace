import CountUp from '@/Components/CountUp';
import Icon from '@/Components/Icon';
import AvatarSelect from '@/Components/AvatarSelect';
import { type PageProps } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { type FormEvent } from 'react';

type Summary = { id: number; name: string; logo_url: string | null; planned: number; extra: number; saved: number; editing: number; posted: number; unsaved: number; pending: number; archived: number };
type Entry = { id: number; client_id: number; client_name: string; month: string; position: number; recording_name: string | null; recorded_at: string | null; editing: boolean | number; posted: boolean | number; notes: string | null; editor_name: string | null; editor_avatar: string | null; updated_at: string; archived: boolean | number };
interface Props extends PageProps {
    filters: { month: string; client_id: string | number; status: string };
    clients: { id: number; name: string; logo_url: string | null }[];
    summary: Summary[];
    totals: Omit<Summary, 'id' | 'name' | 'logo_url'>;
    entries: { data: Entry[]; current_page: number; last_page: number; total: number; prev_page_url: string | null; next_page_url: string | null };
    timezone: string;
}

export default function ProductionTeamReport() {
    const { productionReport } = usePage<PageProps & { productionReport: Props }>().props;
    const { filters, clients, summary, totals, entries, timezone } = productionReport;
    const form = useForm({ month: filters.month, client_id: String(filters.client_id), status: filters.status === 'archived' ? 'all' : filters.status });
    const submit = (event: FormEvent) => { event.preventDefault(); form.transform(data => ({ ...Object.fromEntries(new URLSearchParams(window.location.search)), ...data, page: 1 })); form.get('/clients-calendar/reports'); };
    const csv = '/clients-calendar/reports/production-team/export?' + new URLSearchParams({ month: filters.month, client_id: String(filters.client_id), status: filters.status === 'archived' ? 'all' : filters.status });
    const logoByClient = new Map(summary.map(client => [client.id, client.logo_url]));
    const plannedClients = summary.filter(client => client.planned || client.extra || client.saved);
    return <div className="unified-production-report">



        <section className="production-report-section"><h2 data-ui-copy="copy-4b18f1ff0bff">Client progress</h2>
            <div className="table-container management-table-desktop"><table><thead><tr><th data-ui-copy="copy-c6f6f75907dc">Client</th><th>Package</th><th>Extra</th><th data-ui-copy="copy-5c8dc94d9d08">Editing</th><th>Posted</th></tr></thead><tbody>
                {plannedClients.map(client => <tr key={client.id}><td><Link className="production-report-client-link" href={'/clients-calendar/production-team/' + client.id + '?month=' + filters.month}>{client.logo_url && <img src={client.logo_url} alt="" />}{client.name}</Link></td><td>{client.planned}</td><td>{client.extra || 0}</td><td>{client.editing}</td><td>{client.posted}</td></tr>)}
            </tbody></table></div>
            <div className="management-mobile-list">{plannedClients.map(client => <article key={client.id} className="card production-report-client"><Link className="production-report-client-link" href={'/clients-calendar/production-team/' + client.id + '?month=' + filters.month}>{client.logo_url && <img src={client.logo_url} alt="" />}<h3>{client.name}</h3></Link><div><span>Package: {client.planned}{client.extra ? ' · Extra: ' + client.extra : ''}</span><span>Editing: {client.editing} · Posted: {client.posted}</span></div></article>)}</div>
            {plannedClients.length === 0 && <p className="production-tracking-help" data-ui-copy="copy-d414408774d4">No production rows planned for this selection. Set client Reels targets or monthly overrides in Production Team.</p>}
        </section>
    </div>;
}
