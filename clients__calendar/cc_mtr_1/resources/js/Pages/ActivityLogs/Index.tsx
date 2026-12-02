import { Activity, LogIn, CheckCircle, UserRound, Globe, Monitor, ShieldCheck, Bell, Settings, Users, Palette } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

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
    metadata: { method?: string; fields?: string[]; changes?: Record<string, { before: unknown; after: unknown }>; client_name?: string; month?: string; position?: number; historical?: boolean } | null;
    created_at: string;
};
type Filters = { from: string; to: string; user_id: string; category: string; search: string };
type LogPage = { items: Log[]; hasMore: boolean };
type Props = PageProps & { logs: LogPage; users: { id: number; name: string }[]; categories: string[]; filters: Partial<Filters> };

const emptyFilters: Filters = { from: '', to: '', user_id: '', category: '', search: '' };

function activityLabel(log: Log) {
    if (/heartbeat/.test(log.description)) return 'Workspace presence checked';
    if (/notifications.*status/.test(log.description)) return 'Checked notification status';
    if (/notifications.*push/.test(log.description)) return 'Updated push notifications';
    if (!/^Created or submitted |^Updated |^Deleted /.test(log.description) || log.metadata?.client_name) return log.description;
    const name = (log.route_name || (!/^(post|put|patch|delete)$/i.test(log.action) ? log.action : '') || log.description).replace(/^Created or submitted /, '').replace(/clients[- ]calendar\//g, '').replace(/workspace[./]/g, '');
    const verb = log.metadata?.method === 'DELETE' ? 'Deleted' : /PUT|PATCH/.test(log.metadata?.method || '') ? 'Updated' : 'Submitted';
    return verb + ' · ' + name.replace(/[./_-]+/g, ' ').replace(/\b(store|index)\b/g, '').trim();
}
function activityIcon(log: Log) {
    const text = [log.category, log.action, log.route_name, log.description].join(' ');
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
                const result = await response.json() as { logs: LogPage };
                if (alive) {
                    setLogs(previous => {
                        const latestId = result.logs.items.at(-1)?.id ?? 0;
                        return [...result.logs.items, ...previous.filter(item => item.id < latestId)];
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
        const beforeId = Math.min(...logs.map(log => log.id));
        if (!Number.isFinite(beforeId)) return;
        setLoadingOlder(true);
        const query = new URLSearchParams([...Object.entries(filters).filter(([, value]) => value), ['before_id', String(beforeId)]]);
        try {
            const response = await fetch(`/clients-calendar/activity-logs/feed?${query}`, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
            if (!response.ok) throw new Error('Could not load older activity.');
            const result = await response.json() as { logs: LogPage };
            setLogs(current => [...current, ...result.logs.items.filter(item => !current.some(existing => existing.id === item.id))]);
            setHasMore(result.logs.hasMore);
        } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load older activity.'); }
        finally { setLoadingOlder(false); }
    };
    const deviceName = (agent: string | null) => {
        if (!agent) return 'Unknown browser/device';
        const os = /Windows NT/i.test(agent) ? 'Windows' : /Mac OS X/i.test(agent) ? 'macOS' : /Android/i.test(agent) ? 'Android' : /iPhone|iPad/i.test(agent) ? 'iOS' : /Linux/i.test(agent) ? 'Linux' : 'Device';
        const browser = /Edg\//i.test(agent) ? 'Edge' : /Firefox\//i.test(agent) ? 'Firefox' : /Chrome\//i.test(agent) ? 'Chrome' : /Safari\//i.test(agent) ? 'Safari' : 'Browser';
        return `${browser} on ${os}`;
    };

    return <AuthenticatedLayout title="Activity Log" data-ui-title="copy-638119baa6d9">
        <Head title="Activity Log" data-ui-title="copy-638119baa6d9" />
        <section className="card activity-filter-card">
            <div className="activity-filter-heading">
                <div className="activity-filter-intro"><h1 className="card-title" data-ui-copy="copy-e2856659fb72">Activity log</h1><p className="batch-task-help" data-ui-copy="copy-e7e2b11a0b1f">Recent workspace activity, updated automatically.</p></div>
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
                <p><span className="activity-log-action-icon" aria-hidden="true">{(() => { const Icon = activityIcon(log); return <Icon size={18} />; })()}</span>{activityLabel(log)} <span className={`badge activity-category-tag activity-category-${log.category}`}>{log.category}</span></p>
                <details className="activity-technical"><summary>Event details</summary><div className="activity-log-meta"><span><Globe size={13} /><span data-ui-copy="copy-62cfcc5da9e0">IP: </span>{log.ip_address || <span data-ui-copy="copy-4a115da6a0d1">{"Unavailable"}</span>}</span><span><Monitor size={13} />{deviceName(log.user_agent)}</span><span>{log.metadata?.method || '—'}{log.route_name ? ` · ${log.route_name}` : ''}</span><span><ShieldCheck size={13} /><span data-ui-copy="copy-62d5f9039ecf">HTTP </span>{log.status_code ?? '—'}</span></div>
                {log.metadata?.client_name && <small><span data-ui-copy="copy-3ce24894c23b">Production: </span>{log.metadata.client_name}<span data-ui-copy="copy-bd52a847ee36">· plan </span>{log.metadata.month}<span data-ui-copy="copy-f817f263371f">· XAM </span>{log.metadata.position}{log.metadata.historical ? <span data-ui-copy="copy-aaa28ff0ce0d">{" · history imported from recorded production changes"}</span> : ''}</small>}
                {log.metadata?.changes && Object.entries(log.metadata.changes).map(([field, change]) => <small key={field} style={{ display: 'block', marginTop: 5 }}><strong>{field.replaceAll('_', ' ')}:</strong> {String(change.before ?? '—')} → {String(change.after ?? '—')}</small>)}
                {log.metadata?.fields?.length ? <small><span data-ui-copy="copy-eaeda8d4a933">Changed/request fields (values omitted): </span>{log.metadata.fields.join(', ')}</small> : null}
                {log.user_agent && <details><summary data-ui-copy="copy-a253edfc3de5">Browser details</summary><code>{log.user_agent}</code></details>}
                </details>
            </article>)}
            {!logs.length && <div className="card empty-state"><h2 data-ui-copy="copy-516af6cd8d8a">No matching activity</h2><p data-ui-copy="copy-f828053259d4">New events will appear here automatically.</p></div>}
        </div>
        {hasMore && logs.length > 0 && <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}><button className="btn btn-secondary" type="button" onClick={() => void loadOlder()} disabled={loadingOlder}>{loadingOlder ? <span data-ui-copy="copy-59da2bf980af">{"Loading…"}</span> : <span data-ui-copy="copy-a51f2be39083">{"Load older activity"}</span>}</button></div>}
    </AuthenticatedLayout>;
}
