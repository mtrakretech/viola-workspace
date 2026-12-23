import { useEffect, useRef, useState } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { Logo, State, day, money, number, one, when, words, type Campaign } from './sponsor';

type Day = { date: string; spend: number; impressions: number; clicks: number; link_clicks: number };
type Full = Campaign & { reach?: number; link_clicks?: number; messages?: number; post_engagement?: number; objective?: string; business?: string; page?: string; instagram?: string | null; ad_account_id?: string };
type Report = { fetched_at: string; stale: boolean; campaign: Full; daily: Day[] };
const dayName = (date: string) => day(Date.parse(date.slice(0, 10) + 'T12:00:00Z'));

export function MetaAdsReport({ id, since, until, refresh, cacheTick, onBusyChange }: { id: string; since: string; until: string; refresh: number; cacheTick: number; onBusyChange: (busy: boolean) => void }) {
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
    const query = new URLSearchParams({ campaign_id: id, since, until });
    const queryKey = query.toString();
    if (displayedQuery.current !== queryKey) { setData(null); displayedQuery.current = queryKey; }
    if (refresh > consumedRefresh.current) { query.set('fresh', '1'); consumedRefresh.current = refresh; }
    workspaceRequest('meta-ads/report?' + query).then(result => { if (active) setData(result); }).catch(error => { if (active) setError(error.message); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [id, since, until, refresh, cacheTick, retry]);

  const c = data?.campaign;
  const top = Math.max(0, ...(data?.daily ?? []).map(row => row.spend || 0));
  const details: [string, string | null | undefined][] = c ? [
    ['Started', day(when(c.start))], ['Ends', day(when(c.end))], ['Goal', c.objective && words(c.objective)],
    ['Budget', c.budget && `${money(c.budget.amount)} ${c.budget.type}`],
    ['Planned total', c.budget?.planned_total != null ? money(c.budget.planned_total) : null],
    ['Planned, not spent in this period', c.budget?.planned_total != null ? money(Math.max(0, c.budget.planned_total - c.spend)) : null],
    ['Budget checked', c.budget?.source === 'saved_snapshot' ? `Saved ${c.budget.fetched_at ? day(when(c.budget.fetched_at)) : 'earlier'}, not live` : null],
    ['Page', c.page === 'Unassigned' ? null : c.page], ['Instagram', c.instagram], ['Business', c.business], ['Ad account', c.ad_account_id], ['Campaign ID', c.id],
  ] : [];
  const numbers: [string, string][] = c ? [
    ['Times seen', number(c.impressions)], ['People reached', number(c.reach)], ['All clicks', number(c.clicks)],
    ['Click rate', c.impressions ? (c.clicks / c.impressions * 100).toFixed(2) + '%' : '—'],
    ...(c.result_type === 'link_clicks' ? [] : [['Link clicks', number(c.link_clicks)] as [string, string]]),
    ...(c.result_type === 'messages' ? [] : [['Messages', number(c.messages)] as [string, string]]),
    ['Likes, comments and views', number(c.post_engagement)],
  ] : [];

  return <section className="ls-report" aria-label="Campaign report" aria-busy={busy}>
    {error && <div role="alert" className="ls-error"><p>{error}{data && ' Showing the numbers loaded before.'}</p><button type="button" onClick={() => setRetry(value => value + 1)}>Try again</button></div>}
    {busy && !data && <div className="ls-wait" aria-hidden="true"><i /><i /><i /></div>}
    {data && c && <>
      <div className="ls-card ls-title"><Logo campaign={c} /><div><h3 dir="auto">{c.name}</h3>{c.client && <p dir="auto">{c.client.name}</p>}</div><State campaign={c} /></div>
      {c.issues?.map((issue, index) => <p role="note" key={index} className="ls-issue">{issue.summary} {issue.message}</p>)}
      <dl className="ls-sum">
        <div className="is-spend"><dt>Spent</dt><dd>{money(c.spend)}</dd><small>{since.startsWith('2000') ? 'All time' : since === until ? dayName(since) : `${dayName(since)} – ${dayName(until)}`}</small></div>
        <div><dt>{words(c.result_type)}</dt><dd>{number(c.results)}</dd><small>{money(c.cost_per_result)} per {one(c.result_type)}</small></div>
      </dl>
      <div className={`ls-columns${data.daily.length ? '' : ' is-plain'}`}>
        {data.daily.length > 0 && <section className="ls-card"><h4>Spent per day</h4>
            <div className="ls-chart" role="img" aria-label="Spend per day; the exact numbers are in the table below"><small>{money(top)}</small>{data.daily.map(row => <i key={row.date} title={`${dayName(row.date)}: ${money(row.spend)}`} style={{ height: `${top ? Math.max(1.5, row.spend / top * 100) : 1.5}%` }} />)}</div>
            <div className="ls-axis" aria-hidden="true"><span>{dayName(data.daily[0].date)}</span>{data.daily.length > 1 && <span>{dayName(data.daily.at(-1)!.date)}</span>}</div>
            <div className="ls-days"><table><thead><tr>{['Day', 'Spent', 'Seen', 'Clicks', 'Link clicks'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{data.daily.map(row => <tr key={row.date}><td>{dayName(row.date)}</td><td>{money(row.spend)}</td><td>{number(row.impressions)}</td><td>{number(row.clicks)}</td><td>{number(row.link_clicks)}</td></tr>)}</tbody></table></div>
            <p className="ls-note">Daily numbers are saved now and then, so they can be a little behind the totals.</p>
        </section>}
        <div className="ls-side">
          <section className="ls-card"><h4>Numbers</h4><dl className="ls-facts">{numbers.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="ls-note">People reached is added up per day, so one person can count more than once.</p></section>
          <section className="ls-card"><h4>Details</h4><dl className="ls-facts">{details.filter(([, value]) => value && value !== '—').map(([label, value]) => <div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>)}</dl></section>
        </div>
      </div>
    </>}
  </section>;
}
