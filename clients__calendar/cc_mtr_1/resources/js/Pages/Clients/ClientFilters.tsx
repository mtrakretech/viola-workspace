import { type Client } from '@/types';

export const emptyClientFilters = {
    search: '', status: '', tasks: '', description: '', logo: '', override: '',
    tasksMin: '', tasksMax: '', reelsMin: '', reelsMax: '', postsMin: '', postsMax: '', storiesMin: '', storiesMax: '',
    sort: 'name',
};
export type ClientFiltersState = typeof emptyClientFilters;
type Targets = Record<string, { reels: number; posts: number; stories: number }>;

export function filterClients(clients: Client[], filters: ClientFiltersState, targets: Targets) {
    const range = (value: number, min: string, max: string) => (min === '' || value >= Number(min)) && (max === '' || value <= Number(max));
    const logos = (client: Client) => [client.main_logo_url, client.prepare_logo_url, client.post_logo_url, client.production_logo_url];
    const result = clients.filter(client => {
        const count = client.tasks_count ?? 0;
        return `${client.name} ${client.description ?? ''}`.toLocaleLowerCase().includes(filters.search.trim().toLocaleLowerCase())
            && (!filters.status || client.is_active === (filters.status === 'active'))
            && (!filters.tasks || (filters.tasks === 'with' ? count > 0 : count === 0))
            && (!filters.description || Boolean(client.description?.trim()) === (filters.description === 'with'))
            && (!filters.override || Boolean(targets[String(client.id)]) === (filters.override === 'with'))
            && (!filters.logo || (filters.logo === 'complete' ? logos(client).every(Boolean) : filters.logo === 'missing' ? logos(client).some(value => !value) : filters.logo === 'none' ? logos(client).every(value => !value) : Boolean(client[filters.logo as keyof Client])))
            && range(count, filters.tasksMin, filters.tasksMax)
            && range(client.monthly_reels ?? 0, filters.reelsMin, filters.reelsMax)
            && range(client.monthly_posts ?? 0, filters.postsMin, filters.postsMax)
            && range(client.monthly_stories ?? 0, filters.storiesMin, filters.storiesMax);
    });
    return result.sort((a, b) => {
        const activeFirst = Number(b.is_active) - Number(a.is_active);
        if (activeFirst !== 0) return activeFirst;
        if (filters.sort === 'name-desc') return b.name.localeCompare(a.name);
        const field = { tasks: 'tasks_count', reels: 'monthly_reels', posts: 'monthly_posts', stories: 'monthly_stories' }[filters.sort] as keyof Client | undefined;
        return (field ? Number(b[field] ?? 0) - Number(a[field] ?? 0) : 0) || a.name.localeCompare(b.name);
    });
}

export default function ClientFilters({ value, onChange, count, total, month }: {
    value: ClientFiltersState; onChange: (value: ClientFiltersState) => void; count: number; total: number; month: string;
}) {
    const update = (key: keyof ClientFiltersState, next: string) => onChange({ ...value, [key]: next });
    const active = Object.entries(value).filter(([key, item]) => key !== 'sort' && item !== '').length;
    const select = (key: keyof ClientFiltersState, label: string, options: [string, string][]) => <label className="client-filter-field"><span>{label}</span><select className="form-select" value={value[key]} onChange={e => update(key, e.target.value)}><option value="" data-ui-copy="copy-ed79da0b1be6">All</option>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>;
    return <section className="client-filters" aria-label="Client filters" data-ui-aria-label="copy-65774ab31d18">
        <div className="client-filters-primary">
            <label className="client-filter-search"><span data-ui-copy="copy-8a67a5ef01de">Search clients</span><input type="search" className="form-input" placeholder="Name or description…" value={value.search} onChange={e => update('search', e.target.value)} data-ui-placeholder="copy-58664a4ca503" /></label>
            {select('status', 'Status', [['active', 'Active'], ['inactive', 'Inactive']])}
            <label className="client-filter-field"><span data-ui-copy="copy-f477a77fd542">Sort by</span><select className="form-select" value={value.sort} onChange={e => update('sort', e.target.value)}>{[['name', 'Name A–Z'], ['name-desc', 'Name Z–A'], ['tasks', 'Most tasks'], ['reels', 'Most reels'], ['posts', 'Most designs'], ['stories', 'Most stories']].map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>
        </div>
        <details className="client-filters-advanced">
            <summary><span data-ui-copy="copy-80532d9ad17c">Advanced filters </span><span>{active ? `${active} active` : <span data-ui-copy="copy-d927b5847b84">{"Tasks, quantities & branding"}</span>}</span></summary>
            <div className="client-filters-options">
                {select('tasks', 'Task activity', [['with', 'Has tasks'], ['without', 'No tasks']])}
                {select('description', 'Description', [['with', 'Has description'], ['without', 'Missing description']])}
                {select('logo', 'Logo coverage', [['complete', 'All 4 logos'], ['missing', 'Missing one or more'], ['none', 'No logos'], ['main_logo_url', 'Has main logo'], ['prepare_logo_url', 'Has prepare logo'], ['post_logo_url', 'Has post logo'], ['production_logo_url', 'Has production logo']])}
                {select('override', `Monthly override · ${month}`, [['with', 'Has override'], ['without', 'Uses defaults']])}
            </div>
            <p className="client-filters-help" data-ui-copy="copy-c318876008b1">Quantity ranges use long-term defaults. Leave either limit empty for no limit.</p>
            <div className="client-filters-ranges">{(['tasks', 'reels', 'posts', 'stories'] as const).map(field => <fieldset key={field}><legend>{field === 'posts' ? 'Designs' : field[0].toUpperCase() + field.slice(1)}</legend><div>{(['Min', 'Max'] as const).map(bound => {
                const key = `${field}${bound}` as keyof ClientFiltersState;
                return <label key={bound}><span>{bound}</span><input className="form-input" type="number" min="0" step="1" placeholder={bound === 'Min' ? '0' : 'No limit'} aria-label={`${field} ${bound.toLowerCase()}`} value={value[key]} onChange={e => update(key, e.target.value)} /></label>;
            })}</div></fieldset>)}</div>
        </details>
        <div className="client-filters-footer"><span role="status" aria-live="polite"><span data-ui-copy="copy-59030c845861">Showing </span><strong>{count}</strong><span data-ui-copy="copy-94ac37454ba5">of </span>{total}<span data-ui-copy="copy-9f35ed7c55ba">clients</span>{active > 0 && ` · ${active} filters active`}</span><button type="button" className="btn btn-ghost" disabled={!active && value.sort === 'name'} onClick={() => onChange({ ...emptyClientFilters })} data-ui-copy="copy-605e9be833fb">Clear all</button></div>
    </section>;
}
