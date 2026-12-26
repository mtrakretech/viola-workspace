"use client";
import { bioPath } from "@/lib/base-path";

import { useCallback, useEffect, useRef, useState } from "react";
import LinkIcon from "@/components/link-icon";
import type { Profile } from "@/lib/defaults";
import { MonthlySummary } from "./monthly-summary";
import { PanelHeading, ToggleField } from "./controls";

type Totals = { views: number; clicks: number };
type Stat = { key: string; label: string; kind: string; views: number; clicks: number };
type Payload = { totals: Totals; contacts?: { calls: number; whatsapp: number }; links: Stat[]; error?: string };

const ranges = [7, 30, 90] as const;

export default function AnalyticsPanel({ profile, slug, setContactStats, setSummary }: { profile: Profile; slug: string; setContactStats: (show: boolean) => void; setSummary: (on: boolean, clientId?: string) => void }) {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const pending = useRef<AbortController | null>(null);

  const load = useCallback(async (range: number) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    try {
      const res = await fetch(bioPath(`/api/admin/stats?days=${range}&profile=${encodeURIComponent(slug)}`), { cache: "no-store", signal: controller.signal });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load analytics.");
      if (!controller.signal.aborted) setData(json);
    } catch {
      if (controller.signal.aborted) return;
      setData({ totals: { views: 0, clicks: 0 }, links: [], error: "Could not reach the server." });
    } finally {
      if (pending.current === controller) setLoading(false);
    }
  }, [slug]);

  useEffect(() => { void load(days); return () => pending.current?.abort(); }, [days, load]);

  // Match on the stable link index, not the title: two links can legitimately
  // share a title and must not share their counts.
  const rows = profile.links.map((link, index) => {
    const stats = data?.links.filter(entry => entry.key === `id-${link.id}` || (link.id?.startsWith("legacy-") && entry.key === `link-${link.id.slice(7)}`)) || [];
    return { link, index, views: stats.reduce((n, s) => n + s.views, 0), clicks: stats.reduce((n, s) => n + s.clicks, 0) };
  });

  const totals = data?.totals ?? { views: 0, clicks: 0 };
  const maxClicks = Math.max(1, ...rows.map(row => row.clicks));

  return (
    <div className="appearance-stack">
      <div className="panel settings-panel">
        <PanelHeading title="Performance" description="Anonymous counts of page views and link taps. No IP address, device, or personal data is stored." data-ui-title="copy-8f4f6afa19f7" />

        <div className="analytics-toolbar">
          <div className="analytics-ranges">
            {ranges.map(range => (
              <button key={range} className={days === range ? "active" : ""} onClick={() => setDays(range)}>
                {range}<span data-ui-copy="copy-9f468f5e0f8a">days
              </span></button>
            ))}
          </div>
          <button className="color-reset-button" onClick={() => void load(days)} disabled={loading}>
            {loading ? <span data-ui-copy="copy-fe5020fe683c">{"Loading…"}</span> : <span data-ui-copy="copy-1a30463ebd4f">{"Refresh"}</span>}
          </button>
        </div>

        <div className="analytics-stats">
          <div className="stat-card"><span className="stat-icon stat-icon-purple" data-ui-copy="copy-a43a43ff16ae">◉</span><span><small data-ui-copy="copy-154c0a84cca7">PAGE VIEWS</small><strong>{totals.views.toLocaleString()}</strong></span><em>Last {days} days</em></div>
          <div className="stat-card"><span className="stat-icon stat-icon-green" data-ui-copy="copy-cf40f685e2f9">↗</span><span><small data-ui-copy="copy-817f8993ac4e">LINK TAPS</small><strong>{totals.clicks.toLocaleString()}</strong></span><em>Last {days} days</em></div>
        </div>

        {profile.visibility.contactStats && <div className="analytics-stats">
          <div className="stat-card"><span className="stat-icon stat-icon-green"><LinkIcon name="phone" /></span><span><small>CALL TAPS</small><strong>{(data?.contacts?.calls ?? 0).toLocaleString()}</strong></span><em>Last {days} days</em></div>
          <div className="stat-card"><span className="stat-icon stat-icon-green"><LinkIcon name="whatsapp" /></span><span><small>WHATSAPP TAPS</small><strong>{(data?.contacts?.whatsapp ?? 0).toLocaleString()}</strong></span><em>Last {days} days</em></div>
        </div>}
        <div className="contact-stats-option"><ToggleField label="Show calls and WhatsApp separately" description="How many visitors tapped to call or to open a chat." checked={profile.visibility.contactStats} onChange={setContactStats} /></div>

        {data?.error && (
          <p className="field-warning" role="status">{data.error}</p>
        )}

        {!data?.error && rows.length > 0 && (
          <div className="analytics-table" role="table" aria-label="Clicks per link" data-ui-aria-label="copy-4963caed2eb4">
            <div className="analytics-row analytics-head" role="row">
              <span role="columnheader" data-ui-copy="copy-7319459264eb">Link</span>
              <span role="columnheader" data-ui-copy="copy-74a29d399657">Taps</span>
              <span role="columnheader" data-ui-copy="copy-44be9afa0665">Share</span>
              <span role="columnheader" data-ui-copy="copy-694271484ee0">Status</span>
            </div>
            {rows.map(row => (
              <div className="analytics-row" role="row" key={row.index}>
                <span className="analytics-name" role="cell">
                  <strong>{row.link.title}</strong>
                  <small>{row.link.kind === "link" ? <span data-ui-copy="copy-f9f627292705">{"Website"}</span> : row.link.kind}</small>
                </span>
                <span className="analytics-count" role="cell">{row.clicks.toLocaleString()}</span>
                <span className="analytics-bar" role="cell">
                  <i style={{ width: `${Math.round((row.clicks / maxClicks) * 100)}%` }} />
                </span>
                <span role="cell">
                  {row.link.enabled !== false && row.link.url
                    ? <b className="analytics-on">Live</b>
                    : <b className="analytics-off">Hidden</b>}
                </span>
              </div>
            ))}
          </div>
        )}

        {!data?.error && rows.length === 0 && (
          <div className="font-empty">
            <span data-ui-copy="copy-cf40f685e2f9">↗</span>
            <p><strong data-ui-copy="copy-7bcab63bc463">No links yet</strong><br /><span data-ui-copy="copy-fa9cb4103cef">Add a link in My links and taps will be counted here.</span></p>
          </div>
        )}

        <div className="design-tip">
          <span data-ui-copy="copy-044dcdcf839a">✦</span>
          <p><strong data-ui-copy="copy-8e411270f609">Counts start from deploy.</strong><span data-ui-copy="copy-e02a3e79ec62">There is no backfill of past visits — the table begins recording once this page is live.</span></p>
        </div>
      </div>
      {slug !== "default" && <MonthlySummary profile={profile} slug={slug} onChange={setSummary} />}
    </div>
  );
}
