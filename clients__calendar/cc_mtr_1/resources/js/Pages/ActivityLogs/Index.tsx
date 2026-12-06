import { Activity, LogIn, CheckCircle, UserRound, Globe, Monitor, ShieldCheck, Bell, Settings, Users, Palette, Plus, Pencil, Trash2, LogOut, FileText, Check, ArrowRight, Download, Smartphone } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

type AuditContext = { client?: { id?: number; name: string; logo_url?: string | null; logo_file?: string }; task?: { id: number; name: string; date?: string; prepare_date?: string; production_date?: string; cgi_date?: string; assignees: string[]; notes?: string; external_name?: string } };
type AuditEvent = { type: string; context?: AuditContext; resource: string; id: string | number; name?: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null };
type Snapshot = { before: unknown; after: unknown };
type Log = {
    id: number;
    user_avatar?: string | null;
    user_name: string | null;
    action: string;
    category: string;
    description: string;
    route_name: string | null;
    status_code: number | null;
    ip_address: string | null;
    user_agent: string | null;
    metadata: { method?: string; path?: string; context?: AuditContext; submitted?: Record<string, unknown>; events?: AuditEvent[]; resources?: Record<string, Snapshot>; outcome?: string; files?: { id: string; name: string; size: number; mime?: string }[]; fields?: string[]; changes?: Record<string, { before: unknown; after: unknown }>; client_name?: string; month?: string; position?: number; historical?: boolean } | null;
    created_at: string;
};
type Filters = { from: string; to: string; user_id: string; category: string; search: string };
type LogPage = { items: Log[]; hasMore: boolean };
type Props = PageProps & { logs: LogPage; users: { id: number; name: string }[]; categories: string[]; filters: Partial<Filters> };

const emptyFilters: Filters = { from: '', to: '', user_id: '', category: '', search: '' };

function activityLabel(log: Log) {
    if (log.metadata?.context?.task) return log.description;
    if (log.metadata?.events?.length) return log.metadata.events.map(event => `${event.type === 'deleted' ? 'Deleted' : event.type === 'created' ? 'Added' : /complete|done/.test(log.action) ? 'Completed' : /prepare/.test(log.action) ? 'Prepared' : /read|check/.test(log.action) ? 'Checked' : 'Updated'} ${event.resource.replace(/([a-z])([A-Z])/g, '$1 $2')} · ${event.name || `#${event.id}`}`).join(' / ');
    if (/notifications.*read.all/.test(log.description + log.action)) return 'Marked all notifications as read';
    if (/tasks[. ]complete/.test(log.description + log.action)) return 'Task completed · earlier record has no task identity';
    if (/tasks[. ]prepare/.test(log.description + log.action)) return 'Marked task as prepared';
    if (/tasks[. ]revert/.test(log.description + log.action)) return 'Reopened task';
    if (/heartbeat/.test(log.description)) return 'Workspace presence checked';
    if (/notifications.*status/.test(log.description)) return 'Checked notification status';
    if (/notifications.*push/.test(log.description)) return 'Updated push notifications';
    if (/^Viewed |^Downloaded /.test(log.description)) return log.description;
    if (!/^Created or submitted |^Updated |^Deleted /.test(log.description) || log.metadata?.client_name) return log.description;
    const name = (log.route_name || (!/^(post|put|patch|delete)$/i.test(log.action) ? log.action : '') || log.description).replace(/^Created or submitted /, '').replace(/clients[- ]calendar\//g, '').replace(/workspace[./]/g, '');
    const verb = log.metadata?.method === 'DELETE' ? 'Deleted' : /PUT|PATCH/.test(log.metadata?.method || '') ? 'Updated' : 'Submitted';
    return verb + ' · ' + name.replace(/[./_-]+/g, ' ').replace(/\b(store|index)\b/g, '').trim();
}
function activityIcon(log: Log) {
    const text = [log.category, log.action, log.route_name, log.description].join(' ');
    if (log.metadata?.outcome === 'unsuccessful') return ShieldCheck;
    if (/delete|destroy|remove/.test(text) || log.metadata?.method === 'DELETE') return Trash2;
    if (/logout/.test(text)) return LogOut;
    if (/complete|done|check|read.all/.test(text)) return Check;
    if (/store|create|upload|add/.test(text)) return Plus;
    if (/update|edit|save/.test(text) || /PUT|PATCH/.test(log.metadata?.method || '')) return Pencil;
    if (/notification/.test(text)) return Bell;
    if (/auth|login|logout/.test(text)) return LogIn;
    if (/task|complete/.test(text)) return CheckCircle;
    if (/client/.test(text) && !/heartbeat/.test(text)) return Users;
    if (/profile|user/.test(text)) return UserRound;
    if (/role|permission/.test(text)) return ShieldCheck;
    if (/setting/.test(text)) return Settings;
    if (/production|design|plan/.test(text)) return Palette;
    return Activity;
}
function showValue(value: unknown): string {
    if (value === null || value === undefined) return 'Not set';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    return typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
}
const fieldNames: Record<string, string> = { status: 'Posting status', prepare_status: 'Preparation status', production_status: 'Production status', cgi_status: 'CGI status', scheduled_date: 'Scheduled for', user_id: 'Assigned user ID', client_id: 'Client ID', work_type_id: 'Work type ID', completed_at: 'Completed at', created_by: 'Created by user ID', id: 'Record ID' };
const fieldLabel = (field: string) => fieldNames[field] || field.replaceAll('_', ' ');
function RecordData({ value }: { value: Record<string, unknown> | null }) {
    if (!value) return null;
    return <dl className="activity-record-data">{Object.entries(value).map(([field, data]) => <div key={field}><dt>{fieldLabel(field)}</dt><dd><pre>{showValue(data)}</pre></dd></div>)}</dl>;
}
function ContextCard({ context, logId }: { context?: AuditContext; logId: number }) {
    if (!context?.client && !context?.task) return null;
    const client = context.client;
    const logo = client?.logo_file ? `/clients-calendar/activity-logs/${logId}/files/${client.logo_file}?preview=1` : client?.logo_url;
    return <div className="activity-context-card">
        {client && <div className="activity-client-identity">{logo ? <img src={logo} alt={`${client.name} logo`} loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} /> : <span className="activity-client-initial">{client.name.slice(0, 2)}</span>}<div><small>Client</small><strong>{client.name}</strong>{client.id && <span>Client #{client.id}</span>}</div></div>}
        {context.task && <div className="activity-task-identity"><strong>{context.task.name} · Task #{context.task.id}</strong><dl><div><dt>Scheduled for</dt><dd>{context.task.date || 'Unscheduled'}</dd></div><div><dt>Assigned to</dt><dd>{context.task.assignees.join(', ') || 'Unassigned'}</dd></div>{context.task.prepare_date && <div><dt>Preparation</dt><dd>{context.task.prepare_date}</dd></div>}{context.task.production_date && <div><dt>Production</dt><dd>{context.task.production_date}</dd></div>}{context.task.cgi_date && <div><dt>CGI</dt><dd>{context.task.cgi_date}</dd></div>}</dl>{context.task.notes && <pre>{context.task.notes}</pre>}</div>}
    </div>;
}
function Changes({ before, after }: Snapshot) {
    const previous = before && typeof before === 'object' ? before as Record<string, unknown> : { value: before };
    const next = after && typeof after === 'object' ? after as Record<string, unknown> : { value: after };
    const fields = Array.from(new Set([...Object.keys(previous), ...Object.keys(next)])).filter(key => JSON.stringify(previous[key]) !== JSON.stringify(next[key]));
    return <div className="activity-change-list">{fields.map(field => <div className="activity-change" key={field}>
        <strong>{fieldLabel(field)}</strong><div className="activity-change-values"><div><span>Before</span><pre>{showValue(previous[field])}</pre></div><ArrowRight size={16} aria-hidden="true" /><div><span>After</span><pre>{showValue(next[field])}</pre></div></div>
    </div>)}</div>;
}
export default function ActivityLogsIndex() {
    const props = usePage<Props>().props;
    const [filters, setFilters] = useState<Filters>({ ...emptyFilters, ...props.filters, user_id: props.filters.user_id?.toString() ?? '' });
    const [logs, setLogs] = useState(props.logs.items);
    const [hasMore, setHasMore] = useState(props.logs.hasMore);
    const [loadingOlder, setLoadingOlder] = useState(false);
    const [updatedAt, setUpdatedAt] = useState(new Date());
    const [error, setError] = useState('');

    useEffect(() => {
        let alive = true;
        let controller: AbortController | null = null;
        const refresh = async () => {
            controller?.abort();
            controller = new AbortController();
            const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
            try {
                const response = await fetch(`/clients-calendar/activity-logs/feed?${query}`, { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: controller.signal });
                if (!response.ok) throw new Error('Could not load activity logs.');
                const result = await response.json() as { logs: LogPage; retainedAfter?: string };
                if (alive) {
                    setLogs(previous => {
                        const oldest = result.logs.items.at(-1);
                        const isOlder = (item: Log) => oldest && (new Date(item.created_at) < new Date(oldest.created_at) || item.created_at === oldest.created_at && item.id < oldest.id);
                        return [...result.logs.items, ...previous.filter(item => isOlder(item) && new Date(item.created_at) >= new Date(result.retainedAfter || filters.from))];
                    });
                    setHasMore(result.logs.hasMore); setUpdatedAt(new Date()); setError('');
                }
            } catch (cause) {
                if (alive && cause instanceof Error && cause.name !== 'AbortError') setError(cause.message);
            }
        };
        setLogs([]);
        void refresh();
        const interval = window.setInterval(() => void refresh(), 5000);
        return () => { alive = false; window.clearInterval(interval); controller?.abort(); };
    }, [filters]);

    const update = (key: keyof Filters, value: string) => setFilters(current => ({ ...current, [key]: value }));
    const clearFilters = () => setFilters({ ...emptyFilters, from: props.filters.from ?? '', to: props.filters.to ?? '' });
    const loadOlder = async () => {
        const beforeId = logs.at(-1)?.id ?? NaN;
        if (!Number.isFinite(beforeId)) return;
        setLoadingOlder(true);
        const query = new URLSearchParams([...Object.entries(filters).filter(([, value]) => value), ['before_id', String(beforeId)]]);
        try {
            const response = await fetch(`/clients-calendar/activity-logs/feed?${query}`, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
            if (!response.ok) throw new Error('Could not load older activity.');
            const result = await response.json() as { logs: LogPage; retainedAfter?: string };
            setLogs(current => [...current, ...result.logs.items.filter(item => !current.some(existing => existing.id === item.id))]);
            setHasMore(result.logs.hasMore);
        } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load older activity.'); }
        finally { setLoadingOlder(false); }
    };
    const deviceName = (agent: string | null) => {
        if (!agent) return 'Unknown browser/device';
        const os = /Windows NT/i.test(agent) ? 'Windows' : /iPhone|iPad/i.test(agent) ? 'iOS' : /Android/i.test(agent) ? 'Android' : /Mac OS X/i.test(agent) ? 'macOS' : /Linux/i.test(agent) ? 'Linux' : 'Device';
        const browser = /Edg\//i.test(agent) ? 'Edge' : /Firefox\//i.test(agent) ? 'Firefox' : /Chrome\//i.test(agent) ? 'Chrome' : /Safari\//i.test(agent) ? 'Safari' : 'Browser';
        return `${browser} on ${os}`;
    };

    return <AuthenticatedLayout title="Activity Log" data-ui-title="copy-638119baa6d9">
        <Head title="Activity Log" data-ui-title="copy-638119baa6d9" />
        <section className="card activity-filter-card">
            <div className="activity-filter-heading">
                <div className="activity-filter-intro"><h1 className="card-title" data-ui-copy="copy-e2856659fb72">Activity log</h1><p className="batch-task-help" data-ui-copy="copy-e7e2b11a0b1f">A clear record of workspace actions. Visible for two months, then automatically deleted.</p></div>
                <span className="badge badge-success activity-live-status"><span data-ui-copy="copy-3165d59ddabb">Live · checked </span>{updatedAt.toLocaleTimeString()}</span>
            </div>
            <div className="activity-filters">
                <label><span data-ui-copy="copy-97cbfcb394c7">From (date &amp; time)</span><input className="form-input" type="datetime-local" value={filters.from} onChange={event => update('from', event.target.value)} /></label>
                <label><span data-ui-copy="copy-9e0bf4772b4d">To (date &amp; time)</span><input className="form-input" type="datetime-local" value={filters.to} onChange={event => update('to', event.target.value)} /></label>
                <label><span data-ui-copy="copy-7f410ab5ab19">User</span><select className="form-input form-select" value={filters.user_id} onChange={event => update('user_id', event.target.value)}><option value="" data-ui-copy="copy-6b0bbe1a7c41">All users</option>{props.users.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
                <label><span data-ui-copy="copy-f3a1b81b3f1d">Category</span><select className="form-input form-select" value={filters.category} onChange={event => update('category', event.target.value)}><option value="" data-ui-copy="copy-8e3ead1468e0">All categories</option>{props.categories.map(category => <option key={category} value={category}>{category}</option>)}</select></label>
                <label><span data-ui-copy="copy-65c8bfcb85e1">Search user, IP, action</span><input className="form-input" type="search" value={filters.search} onChange={event => update('search', event.target.value)} placeholder="Search…" data-ui-placeholder="copy-8f6a39c95a9f" /></label>
            <div className="activity-filter-actions"><button className="btn btn-secondary" type="button" onClick={clearFilters} data-ui-copy="copy-b46bead3c4b0">Reset filters</button></div>
            </div>
        </section>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <div className="activity-log-list" aria-live="polite">
            {logs.map(log => <article className={`card activity-log-item activity-category-${log.category}`} key={log.id}>
                <div className="activity-log-top"><span className="activity-log-avatar" aria-hidden="true">{log.user_avatar && <img src={log.user_avatar} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = "none"; }} />}{(log.user_name || "?").split(" ").map(word => word[0]).slice(0,2).join("")}</span><strong>{log.user_name || <span data-ui-copy="copy-e48b6ce40993">{"Guest / unknown user"}</span>}</strong><time dateTime={log.created_at}>{new Date(log.created_at).toLocaleString()}</time></div>
                <p><span className="activity-log-action-icon" aria-hidden="true">{(() => { const Icon = activityIcon(log); return <Icon size={18} />; })()}</span>{activityLabel(log)} <span className={`badge activity-category-tag activity-category-${log.category}`}>{log.category === 'other' && /notification/.test(log.description) ? 'notifications' : log.category}</span></p>
                <ContextCard context={log.metadata?.context} logId={log.id} />
                <section className="activity-event-details" aria-label="Event details">
                    <h3><FileText size={16} /> Event details <span className="activity-event-number">#{log.id}</span></h3>
                    {log.metadata?.outcome === 'unsuccessful' && <p className="alert alert-danger">Request unsuccessful. Submitted values below are not confirmed changes.</p>}
                    {log.metadata?.events?.map((event, index) => <section className="activity-resource" key={index}><h4>{event.type === 'deleted' ? <Trash2 size={15} /> : event.type === 'created' ? <Plus size={15} /> : <Pencil size={15} />}{event.resource.replace(/([a-z])([A-Z])/g, '$1 $2')} · {event.name || `Record #${event.id}`} <span>{event.type}</span></h4><ContextCard context={event.context} logId={log.id} /><Changes before={event.before} after={event.after} /><h5>{event.type === 'deleted' ? 'Deleted record · preserved content' : event.type === 'created' ? 'Created record' : 'Record after this action'}</h5><RecordData value={event.after || event.before} /></section>)}
                    {log.metadata?.resources && Object.entries(log.metadata.resources).filter(([name]) => !log.metadata?.events?.length || /roles|permissions|references|notes/.test(name)).map(([name, snapshot]) => <section className="activity-resource" key={name}><h4><FileText size={15} />{name.replaceAll('_', ' ')}</h4><Changes {...snapshot} /></section>)}
                    {log.metadata?.changes && <section className="activity-resource"><h4><Pencil size={15} />Recorded changes</h4>{Object.entries(log.metadata.changes).map(([field, change]) => <Changes key={field} before={{ [field]: change.before }} after={{ [field]: change.after }} />)}</section>}
                    {!!Object.keys(log.metadata?.submitted || {}).length && <section className="activity-resource"><h4><FileText size={15} />Submitted information</h4><dl className="activity-submitted">{Object.entries(log.metadata!.submitted!).map(([field, value]) => <div key={field}><dt>{field.replaceAll('_', ' ')}</dt><dd><pre>{showValue(value)}</pre></dd></div>)}</dl></section>}
                    {!!log.metadata?.files?.length && <section className="activity-resource"><h4><Download size={15} />Preserved files</h4>{log.metadata.files.map(file => <a className="activity-file" key={file.id} href={`/clients-calendar/activity-logs/${log.id}/files/${file.id}`}>{file.mime?.startsWith('image/') ? <img className="activity-file-preview" src={`/clients-calendar/activity-logs/${log.id}/files/${file.id}?preview=1`} alt={file.name} loading="lazy" /> : <Download size={16} />}<span>{file.name}<small>{(file.size / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 })} KB · retained with this event</small></span></a>)}</section>}
                    {!log.metadata?.events?.length && !log.metadata?.resources && !log.metadata?.changes && !log.metadata?.submitted && <p className="activity-history-note">This earlier event has no saved content snapshot.{log.metadata?.fields?.length ? ` Recorded fields: ${log.metadata.fields.join(', ')}.` : ''}</p>}
                    <div className="activity-log-meta">
                        <span><Globe size={15} /><span><small>IP address</small>{log.ip_address || 'Unavailable'}</span></span>
                        <span>{/iPhone|iPad|Android/.test(log.user_agent || '') ? <Smartphone size={15} /> : <Monitor size={15} />}<span><small>Device</small>{deviceName(log.user_agent)}</span></span>
                        <span><ArrowRight size={15} /><span><small>Request</small>{log.metadata?.method || '—'} · {log.route_name || log.metadata?.path || log.action}</span></span>
                        <span><ShieldCheck size={15} /><span><small>Response</small>HTTP {log.status_code ?? '—'}</span></span>
                    </div>
                    {log.user_agent && <div className="activity-browser"><Monitor size={14} /><div><strong>Browser details</strong><code>{log.user_agent}</code></div></div>}
                </section>
            </article>)}
            {!logs.length && <div className="card empty-state"><h2 data-ui-copy="copy-516af6cd8d8a">No matching activity</h2><p data-ui-copy="copy-f828053259d4">New events will appear here automatically.</p></div>}
        </div>
        {hasMore && logs.length > 0 && <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}><button className="btn btn-secondary" type="button" onClick={() => void loadOlder()} disabled={loadingOlder}>{loadingOlder ? <span data-ui-copy="copy-59da2bf980af">{"Loading…"}</span> : <span data-ui-copy="copy-a51f2be39083">{"Load older activity"}</span>}</button></div>}
    </AuthenticatedLayout>;
}
