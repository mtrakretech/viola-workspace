import Icon from '@/Components/Icon';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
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
    const [search, setSearch] = useState('');
    const filtered = useMemo(() => clients.filter(client => client.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())), [clients, search]);
    const needsEditing = filtered.flatMap(client => (client.needs_editing ?? []).map(entry => ({ client, entry })));
    const recordings = filtered.flatMap(client => client.recordings.map(entry => ({ client, entry }))).sort((a, b) => b.entry.recorded_at.localeCompare(a.entry.recorded_at));
    const selectRange = (nextStart: string, nextEnd: string) => {
        if (nextStart && nextEnd && nextStart <= nextEnd) router.get('/clients-calendar/production-team', { start_date: nextStart, end_date: nextEnd }, { preserveState: true, preserveScroll: true });
    };
    const currentYear = new Date().getFullYear();

    return <AuthenticatedLayout title="Production Team">
        <Head title="Production Team" />
        <header className="production-page-header">
            <div><h1 className="production-page-title"><Icon name="film" size={28} /> Production Team</h1>
                <p className="batch-task-help">Recording-date range · edit and posting may happen later</p></div>
            <div className="production-date-range" aria-label="Production date range">
                <label>From<input aria-label="Range start date" className="form-input" type="date" value={startDate} onChange={event => selectRange(event.target.value, endDate)} /></label>
                <span>to</span>
                <label>Through<input aria-label="Range end date" className="form-input" type="date" value={endDate} onChange={event => selectRange(startDate, event.target.value)} /></label>
                <button className="btn btn-secondary" type="button" onClick={() => selectRange(`${currentYear}-01-01`, `${currentYear}-12-31`)}>This year</button>
            </div>
        </header>
        {needsEditing.length > 0 && <section className="production-needs-editing" aria-labelledby="production-needs-editing-title">
            <div className="production-needs-editing-heading"><div><span className="production-alert-eyebrow">Action required · recording date in selected range</span><h2 id="production-needs-editing-title">XAM recordings waiting for editing</h2></div><strong>{needsEditing.length}</strong></div>
            <div className="production-needs-editing-list">
                {needsEditing.map(({ client, entry }) => <Link key={`${client.id}-${entry.month}-${entry.position}`} className="production-needs-editing-item" href={`/clients-calendar/production-team/${client.id}?month=${entry.month}`}>
                    <span className="production-needs-editing-client">{client.name}</span><span className="production-needs-editing-date">{prettyDate(entry.date)}</span><span className="production-needs-editing-name">XAM: {entry.recording_name} · Plan {entry.month}{entry.xam_changed_at ? ` · XAM entered ${entry.xam_changed_at}` : ''}</span><span className="production-needs-editing-arrow">→</span>
                </Link>)}
            </div>
        </section>}
        <div className="production-directory-toolbar">
            <label><span className="sr-only">Search production clients</span><input type="search" className="form-input" placeholder="Search clients…" value={search} onChange={e => setSearch(e.target.value)} /></label>
            <span className="batch-task-help">{filtered.length} of {clients.length} clients</span>
        </div>
        <h2 className="production-directory-heading">Clients with a plan in the selected range</h2>
        <div className="production-clients-grid">
                {filtered.map(client => <Link key={client.id} className={`card production-client-card ${client.row_count > 0 && client.posted_count === client.row_count ? 'production-client-complete' : ''}`} href={`/clients-calendar/production-team/${client.id}?month=${startDate.slice(0, 7)}`}>
                {client.logo_url ? <img className="production-client-logo" src={client.logo_url} alt={`${client.name} logo`} /> : <div className="production-client-logo production-logo-fallback"><Icon name="film" size={36} /></div>}
                <div><h2>{client.name}</h2><p>{client.reel_target} {client.reel_target === 1 ? 'reel' : 'reels'} · {client.saved_count} with recording dates in range</p><p className="production-client-progress">{client.recordings.length} named XAM · {client.posted_count} posted in range</p>{client.row_count > 0 && client.posted_count >= client.row_count && <span className="badge badge-success">Finished · all planned rows posted</span>}{client.needs_editing.length > 0 && <span className="production-client-pending">{client.needs_editing.length} waiting for editing</span>}</div>
                {!client.is_active && <span className="badge badge-danger">Inactive</span>}
                <span className="production-open-label">Open tracker →</span>
            </Link>)}
        </div>
        {filtered.length === 0 && <div className="empty-state"><Icon name="building" size={36} /><h2 className="empty-state-title">{clients.length ? 'No clients found' : 'No production or recordings in this date range'}</h2><p className="empty-state-text">Try a different client name or date range. Existing recordings are matched by their actual recording date, even when editing happens in a later month.</p></div>}
    </AuthenticatedLayout>;
}
