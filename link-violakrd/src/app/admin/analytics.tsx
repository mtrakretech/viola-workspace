"use client";

import { useCallback, useEffect, useState } from "react";
import type { Profile } from "@/lib/defaults";
import { PanelHeading } from "./controls";

type Totals = { views: number; clicks: number };
type Stat = { key: string; label: string; kind: string; views: number; clicks: number };
type Payload = { totals: Totals; links: Stat[]; error?: string };

const ranges = [7, 30, 90] as const;

export default function AnalyticsPanel({ profile }: { profile: Profile }) {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (range: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/stats?days=${range}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load analytics.");
      setData(json);
    } catch {
      setData({ totals: { views: 0, clicks: 0 }, links: [], error: "Could not reach the server." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(days); }, [days, load]);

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
        <PanelHeading title="Performance" description="Anonymous counts of page views and link taps. No IP address, device, or personal data is stored." />

        <div className="analytics-toolbar">
          <div className="analytics-ranges">
            {ranges.map(range => (
              <button key={range} className={days === range ? "active" : ""} onClick={() => setDays(range)}>
                {range} days
              </button>
            ))}
          </div>
          <button className="color-reset-button" onClick={() => void load(days)} disabled={loading}>
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>

        <div className="analytics-stats">
          <div className="stat-card"><span className="stat-icon stat-icon-purple">◉</span><span><small>PAGE VIEWS</small><strong>{totals.views.toLocaleString()}</strong></span><em>Last {days} days</em></div>
          <div className="stat-card"><span className="stat-icon stat-icon-green">↗</span><span><small>LINK TAPS</small><strong>{totals.clicks.toLocaleString()}</strong></span><em>Last {days} days</em></div>
        </div>

        {data?.error && (
          <p className="field-warning" role="status">{data.error}</p>
        )}

        {!data?.error && rows.length > 0 && (
          <div className="analytics-table" role="table" aria-label="Clicks per link">
            <div className="analytics-row analytics-head" role="row">
              <span role="columnheader">Link</span>
              <span role="columnheader">Taps</span>
              <span role="columnheader">Share</span>
              <span role="columnheader">Status</span>
            </div>
            {rows.map(row => (
              <div className="analytics-row" role="row" key={row.index}>
                <span className="analytics-name" role="cell">
                  <strong>{row.link.title}</strong>
                  <small>{row.link.kind === "link" ? "Website" : row.link.kind}</small>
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
            <span>↗</span>
            <p><strong>No links yet</strong><br />Add a link in My links and taps will be counted here.</p>
          </div>
        )}

        <div className="design-tip">
          <span>✦</span>
          <p><strong>Counts start from deploy.</strong> There is no backfill of past visits — the table begins recording once this page is live.</p>
        </div>
      </div>
    </div>
  );
}
