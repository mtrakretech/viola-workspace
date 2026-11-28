import { ToolBackButton } from '../common/ToolHeader';
import { MetaAdsReport } from './MetaAdsReport';
import './meta-ads.css';
import { MetaAdsSelect } from './MetaAdsSelect';
import { CalendarDays, ArrowDownWideNarrow, ArrowUpWideNarrow, BarChart3, CirclePlay, CircleAlert, Clock3, Pause, CircleCheck, LayoutGrid, Ban, HeartHandshake } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Settings, X } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { MetaAdsSettings } from './MetaAdsSettings';

type Campaign = { id: string; name: string; page: string; status: string; spend: number; results: number | null; result_type: string; cost_per_result: number | null; end: string | null; budget: {type: string; amount: number; planned_total: number; source?: string; fetched_at?: string} | null; issues: {summary: string; message: string}[] };
type CampaignData = { fetched_at: string; stale: boolean; count: number; totals: {spend: number; impressions: number; clicks: number; results_by_type: Record<string, {results: number; cost_per_result: number | null}>}; campaigns: Campaign[] };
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
const money = (value: number | null | undefined) => value == null ? '—' : new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 4}).format(value);
const number = (value: number | null | undefined) => value == null ? '—' : value.toLocaleString();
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
export function MetaAdsDashboard({admin, scope, onClose}: {admin: boolean; scope: string; onClose: () => void}) {
  const [settings, setSettings] = useState(false);
  const [campaignId, setCampaignId] = useState('');
  const [range, setRange] = useState(dates('This month'));
  const [draftRange, setDraftRange] = useState(dates('This month'));
  const [rangeError, setRangeError] = useState('');
  const [preset, setPreset] = useState('This month');
  const [status, setStatus] = useState('running');
  const [sort, setSort] = useState('start');
  const [order, setOrder] = useState('desc');
  const [refresh, setRefresh] = useState(0);
  const [cacheTick, setCacheTick] = useState(0);
  useEffect(() => {
    let lastCheck = Date.now();
    const check = () => { if (document.visibilityState === 'visible' && Date.now() - lastCheck >= 600000) { lastCheck = Date.now(); setCacheTick(value => value + 1); } };
    const timer = window.setInterval(check, 600000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  const consumedRefresh = useRef(0);
  const query = new URLSearchParams({...range, sort, order});
  if (status) query.set('status', status);
  const queryString = query.toString();
  const key = scope + ':' + queryString;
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
    workspaceRequest('meta-ads/campaigns?' + queryString + (fresh ? '&fresh=1' : '')).then(result => {
      if (!active) return;
      saveSnapshot(key, result);
      setLoaded({ key, data: result });
    }).catch(error => {
      if (!active) return;
      if ([401, 403].includes(error.status)) { snapshots.clear(); setLoaded(null); }
      setError(error.message);
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [settings, campaignId, queryString, key, refresh, cacheTick]);
  const control = 'rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2 text-sm';
  return <div className="meta-ads-section absolute inset-0 z-30 overflow-auto"><section aria-label="Live Sponsor" className="meta-ads-panel w-full min-h-full text-zinc-100">
    <header className="flex items-center justify-between gap-3 p-6"><ToolBackButton onClick={onClose} /><div className="min-w-0 flex-1"><h2 className="text-xl font-bold font-display flex items-center gap-3"><HeartHandshake size={23}/>Live Sponsor</h2><p className="text-sm text-zinc-500">Meta Ads</p></div><div className="flex gap-2">{admin && <button className={control} onClick={() => setSettings(!settings)} aria-label={settings ? 'Show campaigns' : 'Meta Ads API settings'}><Settings size={18}/></button>}</div></header>
    <div className="p-4 sm:p-6 space-y-6">{settings ? <MetaAdsSettings/> : <>
      <div className="meta-ads-filters grid grid-cols-2 md:grid-cols-4 gap-3"><MetaAdsSelect label="Date range" value={preset} onChange={value => {setPreset(value); setRangeError(''); if (value !== 'Custom range') {setRange(dates(value)); setDraftRange(dates(value));}}} options={presets.map(value => ({value, label: value, icon: <CalendarDays size={18}/>}))}/><MetaAdsSelect label="Sort campaigns" value={sort} onChange={value => {setSort(value);}} options={Object.entries({spend: 'Spend', name: 'Campaign name', start: 'Start date', end: 'End date', results: 'Results', cost_per_result: 'Cost per result', impressions: 'Impressions'}).map(([value,label]) => ({value,label,icon: <BarChart3 size={18}/>}))}/><MetaAdsSelect label="Sort direction" value={order} onChange={value => {setOrder(value);}} options={[{value:'desc',label:'Descending',icon:<ArrowDownWideNarrow size={18}/>},{value:'asc',label:'Ascending',icon:<ArrowUpWideNarrow size={18}/>}]} /><button disabled={campaignId ? reportBusy : busy} className={'meta-ads-select-trigger justify-center disabled:opacity-50'} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16} className={busy ? 'animate-spin motion-reduce:animate-none' : ''}/>Refresh now</button></div>
      {preset === 'Custom range' && <form className="meta-ads-date-range" onSubmit={event => {event.preventDefault(); if (!draftRange.since || !draftRange.until || draftRange.since > draftRange.until) {setRangeError('Choose a valid date range.'); return;} setRange({...draftRange}); setRangeError('');}}><label>From<input aria-label="From date" type="date" required value={draftRange.since} onChange={event => setDraftRange({...draftRange, since:event.target.value})}/></label><label>To<input aria-label="To date" type="date" required min={draftRange.since} value={draftRange.until} onChange={event => setDraftRange({...draftRange, until:event.target.value})}/></label><button className={control} type="submit">Apply dates</button>{rangeError && <p role="alert" className="text-red-500">{rangeError}</p>}</form>}
      {campaignId ? <MetaAdsReport id={campaignId} since={range.since} until={range.until} refresh={refresh} cacheTick={cacheTick} onBusyChange={setReportBusy} onBack={() => setCampaignId('')}/> : <>
      <div className="flex flex-wrap gap-2" aria-label="Campaign status">{[['','All'],['running','Running'],['error','Error'],['in_review','In review'],['not_delivering','Not delivering'],['paused','Paused'],['finished','Finished']].map(([value,label]) => <button key={value} aria-pressed={status === value} onClick={() => {setStatus(value);}} className={control + ' inline-flex items-center gap-2 transition-colors ' + (status === value ? ' !bg-[var(--workspace-primary,#f4e8be)] !text-zinc-950' : '')}>{({'': <LayoutGrid size={15}/>, running: <CirclePlay size={15}/>, error: <CircleAlert size={15}/>, in_review: <Clock3 size={15}/>, not_delivering: <Ban size={15}/>, paused: <Pause size={15}/>, finished: <CircleCheck size={15}/>})[value]}{label}</button>)}</div>
      {busy && !data && <p role="status" className="animate-pulse motion-reduce:animate-none text-sm text-zinc-500">Loading campaigns…</p>}{error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-500">{error}</p>}
      {data && <><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['Spend', money(data.totals.spend)], ['Planned budget (listed campaigns)', data.campaigns.every(c => c.budget?.planned_total != null) ? money(data.campaigns.reduce((sum,c) => sum + c.budget!.planned_total,0)) : 'Unavailable'], ['Planned less period spend (listed campaigns)', data.campaigns.every(c => c.budget?.planned_total != null) ? money(data.campaigns.reduce((sum,c) => sum + Math.max(0,c.budget!.planned_total-c.spend),0)) : 'Unavailable'], ['Impressions',number(data.totals.impressions)], ['Clicks',number(data.totals.clicks)], ['CTR',data.totals.impressions ? (data.totals.clicks / data.totals.impressions * 100).toFixed(2) + '%' : '—'], ...Object.entries(data.totals.results_by_type || {}).flatMap(([type,total]) => [[type.replaceAll('_',' ') + ' results', number(total.results)], ['Cost per ' + type.replaceAll('_',' '), money(total.cost_per_result)]])].map(([label,value]) => <div key={label} className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-100/50 dark:bg-white/5 p-4"><p className="text-xs text-zinc-500 capitalize">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums">{value}</p></div>)}</div>
      {data.campaigns.some(c => c.budget?.source === 'saved_snapshot') && <p className="text-xs text-amber-200/80">Budgets include saved snapshot values, not verified live budgets. Planned less period spend is an estimate, not an account balance.</p>}
      <p className="text-xs text-zinc-500">Last updated {new Date(data.fetched_at).toLocaleString()} {busy ? ' · Refreshing…' : (data.stale || error) && ' · Showing last saved data'}</p>
      <div className="overflow-x-auto"><table className="meta-ads-campaign-table w-full text-sm text-left"><thead><tr>{['Campaign','Status','Spend','Budget','Planned less period spend','Results','Cost per result','End date'].map(label => <th key={label} className="p-3 border-b border-zinc-200 dark:border-white/10 whitespace-nowrap">{label}</th>)}</tr></thead><tbody>{data.campaigns.map(campaign => <tr key={campaign.id} onClick={() => {setCampaignId(campaign.id);}} className="border-b border-zinc-200 dark:border-white/10"><td data-label="Campaign" className="p-3 min-w-60"><button type="button" className="font-medium text-left hover:underline focus-visible:outline focus-visible:outline-2 rounded" onClick={() => {setCampaignId(campaign.id);}} aria-label={"Open report for " + campaign.name}>{campaign.name}</button><p className="text-xs text-zinc-500">{campaign.page}</p>{campaign.status === 'error' && campaign.issues.map((issue,index) => <p className="text-xs text-red-500 mt-2" key={index}>{issue.summary} {issue.message}</p>)}</td><td data-label="Status" className="p-3"><span className={'rounded-full px-2 py-1 text-xs whitespace-nowrap ' + (campaign.status === 'error' ? 'bg-red-500/10 text-red-500' : campaign.status === 'running' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-zinc-500/10')}>{campaign.status.replaceAll('_',' ')}</span></td><td data-label="Spend" className="p-3">{money(campaign.spend)}</td><td data-label="Budget" className="p-3">{campaign.budget ? `${money(campaign.budget.amount)} ${campaign.budget.type}` : '—'}{campaign.budget?.source === 'saved_snapshot' && <span className="block text-xs text-zinc-400">Saved snapshot{campaign.budget.fetched_at ? ' · ' + new Date(campaign.budget.fetched_at).toLocaleDateString() : ''}</span>}</td><td data-label="Planned less period spend" className="p-3">{campaign.budget?.planned_total != null ? money(Math.max(0,campaign.budget.planned_total - campaign.spend)) : 'Unavailable'}</td><td data-label="Results" className="p-3">{number(campaign.results)}<span className="block text-xs text-zinc-500">{campaign.result_type?.replaceAll('_',' ')}</span></td><td data-label="Cost per result" className="p-3">{money(campaign.cost_per_result)}</td><td data-label="End date" className="p-3 whitespace-nowrap">{campaign.end ? new Date(campaign.end).toLocaleDateString() : '—'}</td></tr>)}</tbody></table>{!data.campaigns.length && <p className="p-6 text-center text-zinc-500">No campaigns match these filters.</p>}</div></>}
    </>}</>}</div>
  </section></div>;
}
