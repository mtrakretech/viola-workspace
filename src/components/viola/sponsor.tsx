import { useState } from 'react';

export type Campaign = {
  id: string; name: string; status: string; spend: number; impressions: number; clicks: number; page_id?: string;
  results: number | null; result_type: string | null; cost_per_result: number | null; start: string | null; end: string | null;
  client?: { name: string; logo: string | null } | null;
  budget: { type: string; amount: number; planned_total: number; source?: string; fetched_at?: string } | null;
  issues: { summary: string; message: string }[];
};

export const number = (value: number | null | undefined) => value == null ? '—' : value.toLocaleString('en-US');
/** Cents for normal amounts, three decimals for the tiny price of one click. */
export const money = (value: number | null | undefined) => value == null ? '—' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: value > 0 && value < 1 ? 3 : 2 }).format(value);
export const words = (value?: string | null) => (value || 'results').replaceAll('_', ' ');
export const one = (type?: string | null) => words(type).replace(/s$/, '');
export const statuses: Record<string, string> = { running: 'Running', in_review: 'In review', not_delivering: 'Not delivering', error: 'Error', paused: 'Paused', finished: 'Finished' };

/** "+0300" without a colon is not read by every iPhone. */
export const when = (value?: string | null) => { const time = value ? Date.parse(value.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')) : NaN; return Number.isNaN(time) ? null : time; };
export const day = (time: number | null) => {
  if (time == null) return '—';
  const same = new Date(time).getFullYear() === new Date().getFullYear();
  return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(same ? {} : { year: 'numeric' }) });
};
export function timing(campaign: Pick<Campaign, 'start' | 'end' | 'status'>) {
  const start = when(campaign.start), end = when(campaign.end), now = Date.now();
  if (end == null) return { text: 'No end date', soon: false, part: null };
  const left = end - now;
  if (left <= 0) return { text: `Ended ${day(end)}`, soon: false, part: null };
  if (campaign.status !== 'running') return { text: `Until ${day(end)}`, soon: false, part: null };
  const hours = left / 3_600_000;
  const text = hours < 1 ? `${Math.max(1, Math.round(left / 60_000))} min left` : hours < 48 ? `${Math.round(hours)} h left` : `${Math.round(hours / 24)} days left`;
  return { text, soon: hours < 24, part: start != null && end > start ? Math.min(1, Math.max(0, (now - start) / (end - start))) : null };
}

export function Logo({ campaign }: { campaign: Pick<Campaign, 'name' | 'client'> }) {
  const [broken, setBroken] = useState(false);
  const logo = campaign.client?.logo;
  return <span className="ls-logo" aria-hidden="true">{logo && !broken ? <img src={logo} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} /> : (campaign.client?.name || campaign.name).match(/[\p{L}\p{N}]/u)?.[0].toUpperCase()}</span>;
}
export function State({ campaign }: { campaign: Pick<Campaign, 'start' | 'end' | 'status'> }) {
  const time = timing(campaign);
  return <span className="ls-state">
    <span className={`ls-dot is-${campaign.status}`}>{statuses[campaign.status] ?? words(campaign.status)}</span>
    <small className={time.soon ? 'is-soon' : undefined}>{time.text}</small>
    {time.part != null && <i aria-hidden="true"><b style={{ width: `${time.part * 100}%` }} /></i>}
  </span>;
}
