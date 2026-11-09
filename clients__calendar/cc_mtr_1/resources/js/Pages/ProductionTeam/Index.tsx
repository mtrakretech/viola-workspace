import Icon from '@/Components/Icon';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { type ProductionClient } from './types';

type Recording = {
    month: string; position: number; recording_name: string; recorded_at: string;
    editing: boolean; posted: boolean; cancelled: boolean; xam_changed_at: string | null; editor_name: string | null;
    editing_at: string | null; posted_at: string | null; archived: boolean;
};
type ClientSummary = ProductionClient & {
    reel_target: number; row_count: number; saved_count: number; posted_count: number; recordings: Recording[];
    needs_editing: { month: string; position: number; date: string; recording_name: string; xam_changed_at: string | null }[];
};
interface Props extends PageProps { startDate: string; endDate: string; clients: ClientSummary[] }

const prettyDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export default function ProductionTeamIndex() {
    const { clients, startDate, endDate } = usePage<Props>().props;
    const filtered = clients;
    const needsEditing = filtered.flatMap(client => (client.needs_editing ?? []).map(entry => ({ client, entry })));
    const recordings = filtered.flatMap(client => client.recordings.map(entry => ({ client, entry }))).sort((a, b) => b.entry.recorded_at.localeCompare(a.entry.recorded_at));
    const selectRange = (nextStart: string, nextEnd: string) => {
        if (nextStart && nextEnd && nextStart <= nextEnd) router.get('/clients-calendar/production-team', { start_date: nextStart, end_date: nextEnd }, { preserveState: true, preserveScroll: true });
    };
    const currentYear = new Date().getFullYear();

    return <AuthenticatedLayout title="Production Team" data-ui-title="copy-8d99f23a4a01">
        <Head title="Production Team" data-ui-title="copy-8d99f23a4a01" />
        <header className="production-page-header">
            <div><span className="workspace-section-eyebrow" data-ui-copy="copy-92f09ad903d4">WORKSPACE / PRODUCTION</span><h1 className="production-page-title"><Icon name="film" size={28} /><span data-ui-copy="copy-b83f4140ddf4">Production Team</span></h1></div>
            <div className="production-date-range" aria-label="Production date range" data-ui-aria-label="copy-675d5fdc2d01">
                <label><span data-ui-copy="copy-76929162c331">From</span><input aria-label="Range start date" className="form-input" type="date" value={startDate} onChange={event => selectRange(event.target.value, endDate)} data-ui-aria-label="copy-a5bcc19fedac" /></label>
                <span data-ui-copy="copy-ad7a914446b7">to</span>
                <label><span data-ui-copy="copy-aee8cb566806">Through</span><input aria-label="Range end date" className="form-input" type="date" value={endDate} onChange={event => selectRange(startDate, event.target.value)} data-ui-aria-label="copy-dd6f2f60e743" /></label>
                <button className="btn btn-secondary" type="button" onClick={() => selectRange(`${currentYear}-01-01`, `${currentYear}-12-31`)} data-ui-copy="copy-81f0c1f73a4a">This year</button>
            </div>
        </header>
        {needsEditing.length > 0 && <section className="production-needs-editing" aria-labelledby="production-needs-editing-title">
            <div className="production-needs-editing-heading"><div><h2 id="production-needs-editing-title" data-ui-copy="copy-8e6dcc5206b7">XAM recordings waiting for editing</h2></div><strong>{needsEditing.length}</strong></div>
            <div className="production-needs-editing-list">
                {needsEditing.map(({ client, entry }) => <Link key={`${client.id}-${entry.month}-${entry.position}`} className="production-needs-editing-item" href={`/clients-calendar/production-team/${client.id}?month=${entry.month}`}>
                    <span className="production-needs-editing-client">{client.name}</span><span className="production-needs-editing-date">{prettyDate(entry.date)}</span><span className="production-needs-editing-name"><span data-ui-copy="copy-960425286eac">XAM: </span>{entry.recording_name}<span data-ui-copy="copy-c050c001c80b">· Plan </span>{entry.month}{entry.xam_changed_at ? ` · XAM entered ${entry.xam_changed_at}` : ''}</span><span className="production-needs-editing-arrow" data-ui-copy="copy-f1fbf80004cd">→</span>
                </Link>)}
            </div>
        </section>}
        <div className="production-clients-grid">
                {filtered.map(client => <Link key={client.id} className={`card production-client-card ${client.row_count > 0 && client.posted_count === client.row_count ? 'production-client-complete' : ''}`} href={`/clients-calendar/production-team/${client.id}?month=${startDate.slice(0, 7)}`}>
                {client.logo_url ? <img className="production-client-logo" src={client.logo_url} alt={`${client.name} logo`} /> : <div className="production-client-logo production-logo-fallback"><Icon name="film" size={36} /></div>}
                <div><h2>{client.name}</h2><p>{client.reel_target} {client.reel_target === 1 ? <span data-ui-copy="copy-47193aaeb234">{"reel"}</span> : <span data-ui-copy="copy-fd8c2a70b337">{"reels"}</span>} · {client.saved_count}<span data-ui-copy="copy-9e68bf5eb5cd">with recording dates in range</span></p><p className="production-client-progress">{client.recordings.length}<span data-ui-copy="copy-0c0a5dbdf8a6">named XAM · </span>{client.posted_count}<span data-ui-copy="copy-cf8cf7249992">posted in range</span></p>{client.row_count > 0 && client.posted_count >= client.row_count && <span className="badge badge-success" data-ui-copy="copy-88b054358c73">Finished · all planned rows posted</span>}{client.needs_editing.length > 0 && <span className="production-client-pending">{client.needs_editing.length}<span data-ui-copy="copy-8f7930d7eec6">waiting for editing</span></span>}</div>
                {!client.is_active && <span className="badge badge-danger" data-ui-copy="copy-0863504d92b7">Inactive</span>}
                <span className="production-open-label" data-ui-copy="copy-95faf3a409a5">Open tracker →</span>
            </Link>)}
        </div>
        {filtered.length === 0 && <div className="empty-state"><Icon name="building" size={36} /><h2 className="empty-state-title" data-ui-copy="copy-7e08b978dd33">'No production or recordings in this date range'</h2><p className="empty-state-text" data-ui-copy="copy-c88e9791ec7b">Try a different date range. Existing recordings are matched by their actual recording date, even when editing happens in a later month.</p></div>}
    </AuthenticatedLayout>;
}
