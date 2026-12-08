import { useEffect, useRef, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

import { BackIcon } from '../common/BackIcon';
type Report = { fetched_at: string; stale: boolean; campaign: Record<string, any>; daily: Record<string, any>[] };
const number = (value: unknown) => typeof value === 'number' ? value.toLocaleString() : '—';
const money = (value: unknown) => typeof value === 'number' ? new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 4}).format(value) : '—';
export function MetaAdsReport({id, since, until, refresh, cacheTick, onBusyChange, onBack}: {id: string; since: string; until: string; refresh: number; cacheTick: number; onBusyChange: (busy: boolean) => void; onBack: () => void}) {
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const consumedRefresh = useRef(refresh);
  const displayedQuery = useRef('');
  const [busy, setBusy] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => { onBusyChange(busy); return () => onBusyChange(false); }, [busy, onBusyChange]);
  useEffect(() => {
    let active = true;
    setBusy(true); setError('');
    const query = new URLSearchParams({campaign_id: id, since, until});
    const queryKey = query.toString();
    if (displayedQuery.current !== queryKey) { setData(null); displayedQuery.current = queryKey; }
    if (refresh > consumedRefresh.current) { query.set('fresh', '1'); consumedRefresh.current = refresh; }
    workspaceRequest('meta-ads/report?' + query).then(result => {if (active) setData(result);}).catch(error => {if (active) setError(error.message);}).finally(() => {if (active) setBusy(false);});
    return () => {active = false;};
  }, [id, since, until, refresh, cacheTick, retry]);
  const c = data?.campaign;
  return <section className="space-y-6" aria-label="Campaign report" aria-busy={busy}>
    <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-medium text-[var(--workspace-primary,#b99a54)]"><BackIcon size={18}/>Back to campaigns</button>
    {error && <div role="alert" className="text-red-400"><p>{error}</p>{data && <p className="text-xs">Showing previously loaded metrics.</p>}<button type="button" className="underline" onClick={() => setRetry(value => value + 1)}>Retry report</button></div>}
    {busy && <p role="status">{data ? 'Refreshing campaign report…' : 'Loading campaign report…'}</p>}
    {data && c && <>
      <div><p className="text-xs uppercase tracking-widest text-zinc-500">Campaign report · {since} — {until}</p><h3 className="mt-2 text-2xl font-bold break-words">{c.name}</h3><p className="mt-2 text-sm text-zinc-500">{c.page} · {c.instagram} · {c.business}</p></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[
        ['Spend',money(c.spend)], ['Results',number(c.results)], ['Cost per result',money(c.cost_per_result)], ['Impressions',number(c.impressions)], ['Reach (sum)',number(c.reach)], ['Clicks',number(c.clicks)], ['Link clicks',number(c.link_clicks)], ['Messages',number(c.messages)], ['Post engagement',number(c.post_engagement)], ['CTR',c.impressions ? (c.clicks / c.impressions * 100).toFixed(2) + '%' : '—']
      ].map(([label,value]) => <div className="meta-ads-report-card" key={label}><p className="text-xs text-zinc-500">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums">{value}</p></div>)}</div>
      {c.issues?.map((issue: any,index: number) => <p role="note" key={index} className="text-sm text-red-500">{issue.summary} {issue.message}</p>)}
      <div className="grid gap-4 lg:grid-cols-2"><section className="meta-ads-report-card space-y-3"><h4 className="font-semibold flex gap-2 items-center"><BarChart3 size={18}/>Saved daily performance</h4><p className="text-xs text-zinc-500">Daily rows come from the saved snapshot and may lag the campaign totals above.</p>
        {data.daily.length ? <><div className="flex items-end gap-2 h-32" role="img" aria-label="Daily spend chart; exact values in the table below">{data.daily.map((day,index) => <div key={index} className="flex-1 rounded-t bg-[var(--workspace-primary,#b99a54)] min-w-1" style={{height: (Math.max(...data.daily.map(day => day.spend)) ? day.spend / Math.max(...data.daily.map(day => day.spend)) * 100 : 0) + '%'}} title={day.date + ': ' + money(day.spend)}/>)}</div><div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">Daily campaign metrics</caption><thead><tr>{['Date','Spend','Impressions','Clicks','Link clicks'].map(label => <th className="p-2 text-left" key={label}>{label}</th>)}</tr></thead><tbody>{data.daily.map((day,index) => <tr key={index}><td className="p-2 whitespace-nowrap">{day.date}</td><td className="p-2">{money(day.spend)}</td><td className="p-2">{number(day.impressions)}</td><td className="p-2">{number(day.clicks)}</td><td className="p-2">{number(day.link_clicks)}</td></tr>)}</tbody></table></div></> : <p className="text-sm text-zinc-500">No daily data returned for this date range.</p>}
      </section><section className="meta-ads-report-card"><h4 className="font-semibold mb-4">Campaign details</h4><dl className="space-y-3 text-sm">{Object.entries({Status:c.status, 'Delivery status':c.delivery_status, Objective:c.objective, 'Result type':c.result_type, Started:c.start, Ends:c.end, Business:c.business, Page:c.page, Instagram:c.instagram, 'Campaign ID':c.id, 'Ad account ID':c.ad_account_id, Budget:c.budget ? money(c.budget.amount) + ' ' + c.budget.type : null, 'Budget source': c.budget?.source === 'saved_snapshot' ? 'Saved snapshot (not verified live)' : 'Live API', 'Budget saved at': c.budget?.fetched_at, 'Planned total': c.budget ? money(c.budget.planned_total) : null, 'Planned less selected-period spend': c.budget?.planned_total != null ? money(Math.max(0,c.budget.planned_total-c.spend)) : 'Unavailable'}).map(([label,value]) => <div key={label} className="flex justify-between gap-6"><dt className="text-zinc-500">{label}</dt><dd className="text-right break-words">{value || '—'}</dd></div>)}</dl></section></div>
      <p className="text-xs text-zinc-500">Last updated {new Date(data.fetched_at).toLocaleString()}{data.stale && ' · Showing last saved data'}. Reach is summed and may overstate unique reach. Audience, placement and video breakdowns are not provided by this API response.</p>
    </>}
  </section>;
}
