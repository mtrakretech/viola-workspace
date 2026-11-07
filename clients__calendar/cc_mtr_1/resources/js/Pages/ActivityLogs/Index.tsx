import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { type PageProps } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

type Log = {
    id: number;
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

    return <AuthenticatedLayout title="Activity Log">
        <Head title="Activity Log" />
        <section className="card activity-filter-card">
            <div className="activity-filter-heading">
                <div className="activity-filter-intro"><h1 className="card-title">Activity Log</h1><p className="batch-task-help">User actions, sign-ins, time, IP address, and browser/device information. Updates automatically every 5 seconds.</p></div>
                <span className="badge badge-success activity-live-status">Live · checked {updatedAt.toLocaleTimeString()}</span>
            </div>
            <div className="activity-filters">
                <label>From (date &amp; time)<input className="form-input" type="datetime-local" value={filters.from} onChange={event => update('from', event.target.value)} /></label>
                <label>To (date &amp; time)<input className="form-input" type="datetime-local" value={filters.to} onChange={event => update('to', event.target.value)} /></label>
                <label>User<select className="form-input" value={filters.user_id} onChange={event => update('user_id', event.target.value)}><option value="">All users</option>{props.users.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
                <label>Category<select className="form-input" value={filters.category} onChange={event => update('category', event.target.value)}><option value="">All categories</option>{props.categories.map(category => <option key={category} value={category}>{category}</option>)}</select></label>
                <label>Search user, IP, action<input className="form-input" type="search" value={filters.search} onChange={event => update('search', event.target.value)} placeholder="Search…" /></label>
            </div>
            <div className="activity-filter-actions"><button className="btn btn-secondary" type="button" onClick={clearFilters}>Reset filters</button></div>
        </section>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <div className="activity-log-list" aria-live="polite">
            {logs.map(log => <article className={`card activity-log-item activity-category-${log.category}`} key={log.id}>
                <div className="activity-log-top"><strong>{log.user_name || 'Guest / unknown user'}</strong><time dateTime={log.created_at}>{new Date(log.created_at).toLocaleString()}</time></div>
                <p>{log.description} <span className={`badge activity-category-tag activity-category-${log.category}`}>{log.category}</span></p>
                <div className="activity-log-meta"><span>IP: {log.ip_address || 'Unavailable'}</span><span>{deviceName(log.user_agent)}</span><span>{log.metadata?.method || '—'}{log.route_name ? ` · ${log.route_name}` : ''}</span><span>HTTP {log.status_code ?? '—'}</span></div>
                {log.metadata?.client_name && <small>Production: {log.metadata.client_name} · plan {log.metadata.month} · XAM {log.metadata.position}{log.metadata.historical ? ' · history imported from recorded production changes' : ''}</small>}
                {log.metadata?.changes && Object.entries(log.metadata.changes).map(([field, change]) => <small key={field} style={{ display: 'block', marginTop: 5 }}><strong>{field.replaceAll('_', ' ')}:</strong> {String(change.before ?? '—')} → {String(change.after ?? '—')}</small>)}
                {log.metadata?.fields?.length ? <small>Changed/request fields (values omitted): {log.metadata.fields.join(', ')}</small> : null}
                {log.user_agent && <details><summary>Browser details</summary><code>{log.user_agent}</code></details>}
            </article>)}
            {!logs.length && <div className="card empty-state"><h2>No matching activity</h2><p>New events will appear here automatically.</p></div>}
        </div>
        {hasMore && logs.length > 0 && <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}><button className="btn btn-secondary" type="button" onClick={() => void loadOlder()} disabled={loadingOlder}>{loadingOlder ? 'Loading…' : 'Load older activity'}</button></div>}
    </AuthenticatedLayout>;
}
