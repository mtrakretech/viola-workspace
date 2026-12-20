import { Video } from "lucide-react";
import type { RecordingCredit } from './types';
import { useProductionMotion } from './useProductionMotion';
import Icon from '@/Components/Icon';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { type ProductionClient } from './types';
import { type CSSProperties, useEffect, useState } from 'react';
import ProductionRequestFeedback from './ProductionRequestFeedback';

type Recording = {
    month: string; position: number; recording_name: string; recorded_at: string;
    editing: boolean; posted: boolean; cancelled: boolean; xam_changed_at: string | null; editor_name: string | null;
    editing_at: string | null; posted_at: string | null; archived: boolean; recorded_by: RecordingCredit | null;
};
type ClientSummary = ProductionClient & {
    reel_target: number; extra_count?: number; row_count: number; saved_count: number; posted_count: number; recordings: Recording[]; primary_color: string | null;
};
type PendingEditing = { recorded_by: RecordingCredit | null; client_id: number; client_name: string; logo_url: string | null; month: string; position: number; date: string | null; recording_name: string; notes: string | null; xam_changed_at: string | null };
interface Props extends PageProps { startDate: string; endDate: string; clients: ClientSummary[]; pendingEditing: PendingEditing[]; pendingPosting: PendingEditing[] }

const prettyDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export default function ProductionTeamIndex() {
    useProductionMotion();
    const { clients, startDate, endDate, pendingEditing, pendingPosting } = usePage<Props>().props;
    const activeClients = clients.filter(client => client.is_active);
    const [range, setRange] = useState({ start: startDate, end: endDate });
    useEffect(() => { setRange({ start: startDate, end: endDate }); }, [startDate, endDate]);
    // The queues are server-rendered. Refresh them whenever this page is opened
    // again (for example after marking a row posted) so finished items vanish.
    useEffect(() => { router.reload({ only: ['pendingEditing', 'pendingPosting'] }); }, []);
    const selectRange = (nextStart: string, nextEnd: string) => {
        if (nextStart && nextEnd && nextStart <= nextEnd) {
            setRange({ start: nextStart, end: nextEnd });
            router.get('/clients-calendar/production-team', { start_date: nextStart, end_date: nextEnd }, { preserveState: true, preserveScroll: true, onError: () => setRange({ start: startDate, end: endDate }) });
        }
    };

    return <AuthenticatedLayout chrome={false} title="Production Team" data-ui-title="copy-8d99f23a4a01">
        <Head title="Production Team" data-ui-title="copy-8d99f23a4a01" />
        <ProductionRequestFeedback />
        <header className="production-page-header production-page-header-responsive">
            <div className="production-header-copy"><h1 className="production-page-title" style={{ display: "flex", alignItems: "center", gap: 10, color: "#ffffff" }}><Video size={24} aria-hidden="true" /><span data-ui-copy="copy-b83f4140ddf4">Production Team</span></h1><p>Track recordings and editing.</p></div>
            <div className="production-date-range" aria-label="Production date range" data-ui-aria-label="copy-675d5fdc2d01">
                <label><span data-ui-copy="copy-76929162c331">From</span><input required aria-label="Range start date" className="form-input" type="date" value={range.start} onChange={event => { const value = event.target.value; if (value) selectRange(value, value > range.end ? value : range.end); }} data-ui-aria-label="copy-a5bcc19fedac" /></label>
                <span data-ui-copy="copy-ad7a914446b7">to</span>
                <label><span data-ui-copy="copy-aee8cb566806">Through</span><input required aria-label="Range end date" className="form-input" type="date" value={range.end} onChange={event => { const value = event.target.value; if (value) selectRange(value < range.start ? value : range.start, value); }} data-ui-aria-label="copy-dd6f2f60e743" /></label>
            </div>
        </header>
        {pendingEditing.length > 0 && <section className="production-needs-editing" aria-labelledby="production-needs-editing-title">
            <div className="production-needs-editing-heading"><div><h2 id="production-needs-editing-title" data-ui-copy="copy-8e6dcc5206b7">XAM Waiting for Editing</h2></div><strong>{pendingEditing.length}</strong></div>
            <div className="production-needs-editing-list">
                {pendingEditing.map((entry, index) => <Link key={`${entry.client_id}-${entry.month}-${entry.position}`} className={`production-needs-editing-item${index === 0 && entry.date ? ' production-needs-editing-oldest' : ''}`} href={`/clients-calendar/production-team/${entry.client_id}?month=${entry.month}&page=${Math.floor((entry.position - 1) / 20) + 1}#production-row-${entry.position}`}>
                    {index === 0 && entry.date && <svg className="production-comet" aria-hidden="true"><rect x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" rx="8" pathLength="100" /><rect className="production-comet-head" x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" rx="8" pathLength="100" /></svg>}
                    {entry.logo_url ? <img loading="lazy" className="production-needs-editing-logo" src={entry.logo_url} alt="" decoding="async" /> : <span className="production-needs-editing-logo production-needs-editing-logo-fallback"><Icon name="film" size={20} /></span>}
                    <span className="production-needs-editing-client">{entry.client_name}</span><span className="production-needs-editing-date">{entry.date ? prettyDate(entry.date) : 'No recording date'}</span>{(entry.notes?.trim() || entry.recording_name?.trim()) && <span className="production-needs-editing-note" dir="auto">{entry.recording_name}{entry.notes?.trim() && entry.notes.trim() !== entry.recording_name.trim() && <><br />{entry.notes}</>}</span>}
                    {entry.recorded_by
                        ? <img loading="lazy" className="production-needs-editing-avatar" src={entry.recorded_by.avatar || '/clients-calendar/images/user-placeholder.svg'} alt={`Recorded by ${entry.recorded_by.name}`} title={entry.recorded_by.name} onError={event => {
                            const image = event.currentTarget;
                            const fallback = '/clients-calendar/images/user-placeholder.svg';
                            if (!image.src.endsWith(fallback)) image.src = fallback;
                        }} />
                        : <span className="production-needs-editing-arrow" aria-hidden="true">→</span>}
                </Link>)}
            </div>
        </section>}
        {pendingPosting.length > 0 && <section className="production-needs-editing production-needs-posting" aria-labelledby="production-needs-posting-title">
            <div className="production-needs-editing-heading"><div><h2 id="production-needs-posting-title">Edited Waiting for Posting</h2></div><strong>{pendingPosting.length}</strong></div>
            <div className="production-needs-editing-list">
                {pendingPosting.map((entry, index) => <Link key={`${entry.client_id}-${entry.month}-${entry.position}`} className={`production-needs-editing-item${index === 0 && entry.date ? ' production-needs-editing-oldest' : ''}`} href={`/clients-calendar/production-team/${entry.client_id}?month=${entry.month}&page=${Math.floor((entry.position - 1) / 20) + 1}#production-row-${entry.position}`}>
                    {index === 0 && entry.date && <svg className="production-comet" aria-hidden="true"><rect x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" rx="8" pathLength="100" /><rect className="production-comet-head" x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" rx="8" pathLength="100" /></svg>}
                    {entry.logo_url ? <img loading="lazy" className="production-needs-editing-logo" src={entry.logo_url} alt="" decoding="async" /> : <span className="production-needs-editing-logo production-needs-editing-logo-fallback"><Icon name="film" size={20} /></span>}
                    <span className="production-needs-editing-client">{entry.client_name}</span><span className="production-needs-editing-date">{entry.date ? prettyDate(entry.date) : 'No recording date'}</span>{(entry.notes?.trim() || entry.recording_name?.trim()) && <span className="production-needs-editing-note" dir="auto">{entry.recording_name}{entry.notes?.trim() && entry.notes.trim() !== entry.recording_name.trim() && <><br />{entry.notes}</>}</span>}
                    {entry.recorded_by
                        ? <img loading="lazy" className="production-needs-editing-avatar" src={entry.recorded_by.avatar || '/clients-calendar/images/user-placeholder.svg'} alt={`Recorded by ${entry.recorded_by.name}`} title={entry.recorded_by.name} onError={event => {
                            const image = event.currentTarget;
                            const fallback = '/clients-calendar/images/user-placeholder.svg';
                            if (!image.src.endsWith(fallback)) image.src = fallback;
                        }} />
                        : <span className="production-needs-editing-arrow" aria-hidden="true">→</span>}
                </Link>)}
            </div>
        </section>}
        <div className="production-clients-grid">
                {activeClients.map(client => <Link key={client.id} className={`card production-client-card ${client.row_count > 0 && client.posted_count === client.row_count ? 'production-client-complete' : ''}`} style={{ '--client-hover-color': /^#[0-9a-f]{6}$/i.test(client.primary_color ?? '') ? client.primary_color : '#a6a6a6' } as CSSProperties} href={`/clients-calendar/production-team/${client.id}?month=${startDate.slice(0, 7)}`}>
                {client.logo_url ? <img loading="lazy" className="production-client-logo" src={client.logo_url} alt={`${client.name} logo`} decoding="async" /> : <div className="production-client-logo production-logo-fallback"><Icon name="film" size={36} /></div>}
                <div className="production-client-details"><h2>{client.name}</h2><dl className="production-client-summary">
                    <div><dt>Package</dt><dd>{client.reel_target}</dd></div>
                    {(client.extra_count ?? 0) > 0 && <div className="production-client-extra"><dt>Extra</dt><dd>+{client.extra_count}</dd></div>}
                    <div><dt>XAM</dt><dd>{client.saved_count}</dd></div>
                    <div><dt>Edited</dt><dd>{client.recordings.filter(recording => recording.editing && !recording.archived && !recording.cancelled).length}</dd></div>
                    <div><dt>Posted</dt><dd>{client.posted_count}</dd></div>
                </dl></div>
            </Link>)}
        </div>
        {activeClients.length === 0 && <div className="empty-state"><Icon name="building" size={36} /><h2 className="empty-state-title" data-ui-copy="copy-7e08b978dd33">'No production or recordings in this date range'</h2><p className="empty-state-text" data-ui-copy="copy-c88e9791ec7b">Try a different date range. Existing recordings are matched by their actual recording date, even when editing happens in a later month.</p></div>}
    </AuthenticatedLayout>;
}
