import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownWideNarrow, CalendarDays, ChevronRight, RefreshCw, Search, Settings, Users, X } from 'lucide-react';
import { ToolBackButton } from '../common/ToolHeader';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { MetaAdsReport } from './MetaAdsReport';
import { MetaAdsSelect } from './MetaAdsSelect';
import { MetaAdsSettings } from './MetaAdsSettings';
import { Logo, State, money, number, one, statuses, when, words, type Campaign } from './sponsor';
import './meta-ads.css';
import './live-sponsor.css';

type CampaignData = { fetched_at: string; stale: boolean; campaigns: Campaign[] };
// Private, in-memory cache: never persist campaign metrics on shared devices.
const snapshots = new Map<string, { data: CampaignData; savedAt: number }>();
window.addEventListener('viola:workspace-signed-out', () => snapshots.clear());
function readSnapshot(key: string) {
  const snapshot = snapshots.get(key);
  return snapshot && Date.now() - snapshot.savedAt < 600_000 ? snapshot.data : null;
}
function saveSnapshot(key: string, data: CampaignData) {
  snapshots.delete(key);
  snapshots.set(key, { data, savedAt: Date.now() });
  if (snapshots.size > 12) snapshots.delete(snapshots.keys().next().value!);
}
const presets = ['Today', 'Yesterday', 'This week', 'Last 7 days', 'This month', 'Last 30 days', 'Maximum', 'Custom range'];
function dates(preset: string) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const end = new Date(today + 'T12:00:00Z');
  const start = new Date(end);
  if (preset === 'Yesterday') { start.setUTCDate(start.getUTCDate() - 1); end.setUTCDate(end.getUTCDate() - 1); }
  if (preset === 'This week') start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  if (preset === 'Last 7 days') start.setUTCDate(start.getUTCDate() - 6);
  if (preset === 'Last 30 days') start.setUTCDate(start.getUTCDate() - 29);
  if (preset === 'This month') start.setUTCDate(1);
  if (preset === 'Maximum') start.setTime(Date.UTC(2000, 0, 1));
  return { since: start.toISOString().slice(0, 10), until: end.toISOString().slice(0, 10) };
}

type Sort = [label: string, value: (campaign: Campaign) => number | string | null, down: boolean];
const sorts: Record<string, Sort> = {
  newest: ['Newest', c => when(c.start), true],
  ending: ['Ending soon', c => { const end = when(c.end); return end != null && end > Date.now() ? end : null; }, false],
  spend: ['Most spend', c => c.spend, true],
  results: ['Most results', c => c.results, true],
  cheap: ['Lowest cost', c => c.cost_per_result, false],
  costly: ['Highest cost', c => c.cost_per_result, true],
  impressions: ['Most seen', c => c.impressions, true],
  name: ['Name A–Z', c => c.name.toLowerCase(), false],
};
/** Campaigns without a value always go last. */
function sorted(campaigns: Campaign[], key: string) {
  const [, value, down] = sorts[key];
  return [...campaigns].sort((a, b) => {
    const x = value(a), y = value(b);
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    return (x < y ? -1 : x > y ? 1 : 0) * (down ? -1 : 1);
  });
}
function totals(campaigns: Campaign[]) {
  const all = { spend: 0, impressions: 0, clicks: 0, results: new Map<string, { count: number; spend: number }>() };
  for (const c of campaigns) {
    all.spend += c.spend || 0; all.impressions += c.impressions || 0; all.clicks += c.clicks || 0;
    if (c.result_type && c.results != null) {
      const type = all.results.get(c.result_type) ?? { count: 0, spend: 0 };
      type.count += c.results; type.spend += c.spend || 0; all.results.set(c.result_type, type);
    }
  }
  return { ...all, results: [...all.results].filter(([, type]) => type.count > 0).sort((a, b) => b[1].spend - a[1].spend) };
}

export function MetaAdsDashboard({ admin, scope, onClose }: { admin: boolean; scope: string; onClose: () => void }) {
  const [settings, setSettings] = useState(false);
  const [campaignId, setCampaignId] = useState('');
  const [preset, setPreset] = useState('This month');
  const [range, setRange] = useState(() => dates('This month'));
  const [draft, setDraft] = useState(range);
  const [rangeError, setRangeError] = useState('');
  const [status, setStatus] = useState('running');
  const [client, setClient] = useState('');
  const [text, setText] = useState('');
  const [sort, setSort] = useState('newest');
  const [refresh, setRefresh] = useState(0);
  const [cacheTick, setCacheTick] = useState(0);
  const page = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  useEffect(() => {
    let lastCheck = Date.now();
    const check = () => { if (document.visibilityState === 'visible' && Date.now() - lastCheck >= 600000) { lastCheck = Date.now(); setCacheTick(value => value + 1); } };
    const timer = window.setInterval(check, 600000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);

  // Every campaign of the period comes in one request; status, client, search and order are applied here, at once.
  const consumedRefresh = useRef(0);
  const query = new URLSearchParams(range).toString();
  const key = scope + ':' + query;
  const [loaded, setLoaded] = useState<{ key: string; data: CampaignData } | null>(null);
  const data = loaded?.key === key ? loaded.data : readSnapshot(key);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [reportBusy, setReportBusy] = useState(false);
  useEffect(() => {
    if (settings || campaignId) { consumedRefresh.current = refresh; return; }
    let active = true;
    setBusy(true); setError('');
    const fresh = refresh > consumedRefresh.current;
    consumedRefresh.current = refresh;
    workspaceRequest('meta-ads/campaigns?' + query + (fresh ? '&fresh=1' : '')).then(result => {
      if (!active) return;
      saveSnapshot(key, result);
      setLoaded({ key, data: result });
    }).catch(error => {
      if (!active) return;
      if ([401, 403].includes(error.status)) { snapshots.clear(); setLoaded(null); }
      setError(error.message);
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [settings, campaignId, query, key, refresh, cacheTick]);

  const clients = useMemo(() => {
    const found = new Map<string, string | null>();
    for (const c of data?.campaigns ?? []) if (c.client && !found.get(c.client.name)) found.set(c.client.name, c.client.logo);
    return [...found].sort(([a], [b]) => a.localeCompare(b));
  }, [data]);
  // A client with nothing in the newly chosen period must not leave an empty page behind.
  const chosen = clients.some(([name]) => name === client) ? client : '';
  const found = useMemo(() => {
    const search = text.trim().toLowerCase();
    return (data?.campaigns ?? []).filter(c => (!chosen || c.client?.name === chosen) && (!search || `${c.name} ${c.client?.name ?? ''}`.toLowerCase().includes(search)));
  }, [data, chosen, text]);
  const shown = useMemo(() => sorted(status ? found.filter(c => c.status === status) : found, sort), [found, status, sort]);
  const sum = useMemo(() => totals(shown), [shown]);
  const count = (value: string) => found.filter(c => c.status === value).length;
  const tabs = [['', 'All', found.length] as const, ...Object.entries(statuses).map(([value, label]) => [value, label, count(value)] as const)].filter(([value, , total]) => total > 0 || value === '' || value === status || value === 'running');

  const open = (id: string) => { listScroll.current = page.current?.scrollTop ?? 0; setCampaignId(id); requestAnimationFrame(() => page.current?.scrollTo(0, 0)); };
  const back = () => {
    if (settings) return setSettings(false);
    if (!campaignId) return onClose();
    setCampaignId(''); requestAnimationFrame(() => page.current?.scrollTo(0, listScroll.current));
  };
  const working = campaignId ? reportBusy : busy;
  const period = preset === 'Custom range' ? `${range.since} – ${range.until}` : preset === 'Maximum' ? 'in total' : preset.toLowerCase();

  return <div ref={page} className="meta-ads-section absolute inset-0 z-30 overflow-auto"><section aria-label="Live Sponsor" className="meta-ads-panel ls">
    <header className="ls-head">
      <ToolBackButton onClick={back} label={settings || campaignId ? 'Back to campaigns' : 'Back to tools'} />
      <div><h2>{settings ? 'Sponsor settings' : 'Live Sponsor'}</h2>
        {!settings && <p role="status">{working ? 'Updating…' : data ? `${data.stale || error ? 'Last saved' : 'Updated'} ${new Date(data.fetched_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Meta Ads'}</p>}</div>
      {!settings && <button type="button" className="ls-icon" disabled={working} aria-label="Refresh now" title="Refresh now" onClick={() => setRefresh(value => value + 1)}><RefreshCw size={18} className={working ? 'is-turning' : undefined} /></button>}
      {admin && !settings && <button type="button" className="ls-icon" aria-label="Sponsor settings" title="Settings" onClick={() => setSettings(true)}><Settings size={18} /></button>}
    </header>

    {settings ? <div className="ls-settings"><MetaAdsSettings /></div> : <>
      <div className={`ls-filters${campaignId ? ' is-report' : ''}`}>
        <MetaAdsSelect label="Date range" value={preset} onChange={value => { setPreset(value); setRangeError(''); if (value !== 'Custom range') { setRange(dates(value)); setDraft(dates(value)); } }} options={presets.map(value => ({ value, label: value, icon: <CalendarDays size={18} /> }))} />
        {!campaignId && <>
          {clients.length > 1 && <MetaAdsSelect label="Client" searchable value={chosen} onChange={setClient} options={[{ value: '', label: 'All clients', icon: <Users size={18} /> }, ...clients.map(([name, logo]) => ({ value: name, label: name, image: logo, icon: <Users size={18} /> }))]} />}
          <MetaAdsSelect label="Order" value={sort} onChange={setSort} options={Object.entries(sorts).map(([value, [label]]) => ({ value, label, icon: <ArrowDownWideNarrow size={18} /> }))} />
          <label className="ls-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Search campaigns" placeholder="Search" value={text} onChange={event => setText(event.target.value)} />{text && <button type="button" aria-label="Clear search" onClick={() => setText('')}><X size={16} /></button>}</label>
        </>}
      </div>
      {preset === 'Custom range' && <form className="ls-range" onSubmit={event => { event.preventDefault(); if (!draft.since || !draft.until || draft.since > draft.until) { setRangeError('Choose a valid date range.'); return; } setRange({ ...draft }); setRangeError(''); }}>
        <label>From<input type="date" required value={draft.since} onChange={event => setDraft({ ...draft, since: event.target.value })} /></label>
        <label>To<input type="date" required min={draft.since} value={draft.until} onChange={event => setDraft({ ...draft, until: event.target.value })} /></label>
        <button type="submit" className="ls-main">Show</button>
        {rangeError && <p role="alert">{rangeError}</p>}
      </form>}

      {campaignId ? <MetaAdsReport id={campaignId} since={range.since} until={range.until} refresh={refresh} cacheTick={cacheTick} onBusyChange={setReportBusy} /> : <>
        {error && <div role="alert" className="ls-error"><p>{error}</p><button type="button" onClick={() => setRefresh(value => value + 1)}>Try again</button></div>}
        {!data && busy && <div className="ls-wait" aria-hidden="true"><i /><i /><i /><i /></div>}
        {data && <>
          <div className="ls-tabs" role="group" aria-label="Campaign status">{tabs.map(([value, label, total]) => <button type="button" key={value} aria-pressed={status === value} className={value === 'error' && total ? 'is-bad' : undefined} onClick={() => setStatus(value)}>{label}<b>{total}</b></button>)}</div>
          {shown.length > 0 && <dl className="ls-sum">
            <div className="is-spend"><dt>Spent {period}</dt><dd>{money(sum.spend)}</dd><small>{shown.length} {shown.length === 1 ? 'campaign' : 'campaigns'}</small></div>
            {sum.results.map(([type, total]) => <div key={type}><dt>{words(type)}</dt><dd>{number(total.count)}</dd><small>{money(total.spend / total.count)} per {one(type)}</small></div>)}
            <div><dt>Times seen</dt><dd>{number(sum.impressions)}</dd><small>{sum.impressions ? `${money(sum.spend / sum.impressions * 1000)} per 1,000` : '—'}</small></div>
            <div><dt>All clicks</dt><dd>{number(sum.clicks)}</dd><small>{sum.impressions ? `${(sum.clicks / sum.impressions * 100).toFixed(2)}% click rate` : '—'}</small></div>
          </dl>}
          {shown.length ? <div className="ls-list">
            <div className="ls-row ls-titles" aria-hidden="true"><span>Campaign</span><span>Status</span><span>Spent</span><span>Results</span><span>Cost each</span><span /></div>
            <ul>{shown.map(campaign => <li key={campaign.id}><button type="button" className="ls-row" aria-label={`Open report for ${campaign.name}`} onClick={() => open(campaign.id)}>
              <span className="ls-name"><Logo campaign={campaign} /><span><strong dir="auto">{campaign.name}</strong>{campaign.client && <small dir="auto">{campaign.client.name}</small>}</span></span>
              <State campaign={campaign} />
              <span className="ls-number" data-label="Spent"><b>{money(campaign.spend)}</b>{campaign.budget?.planned_total != null && <small>{money(campaign.budget.planned_total)} planned</small>}</span>
              <span className="ls-number" data-label="Results"><b>{number(campaign.results)}</b><small>{words(campaign.result_type)}</small></span>
              <span className="ls-number" data-label="Cost each"><b>{money(campaign.cost_per_result)}</b><small>per {one(campaign.result_type)}</small></span>
              <ChevronRight size={18} aria-hidden="true" />
              {campaign.status === 'error' && campaign.issues?.length > 0 && <span className="ls-issue">{campaign.issues.map(issue => [issue.summary, issue.message].filter(Boolean).join(' ')).join(' · ')}</span>}
            </button></li>)}</ul>
            {shown.some(campaign => campaign.budget?.source === 'saved_snapshot') && <p className="ls-note">Planned budgets are the last saved values, not checked live.</p>}
          </div> : <div className="ls-empty"><p>{found.length ? `No ${(statuses[status] ?? '').toLowerCase()} campaigns ${chosen ? `for ${chosen} ` : ''}in this period.` : text || chosen ? 'Nothing matches your search.' : 'No campaigns in this period.'}</p>
            {found.length > 0 ? <button type="button" onClick={() => setStatus('')}>Show all {found.length}</button> : (text || chosen) && <button type="button" onClick={() => { setText(''); setClient(''); }}>Clear search</button>}</div>}
        </>}
      </>}
    </>}
  </section></div>;
}
