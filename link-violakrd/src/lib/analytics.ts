import "server-only";
import { getPool } from "@/lib/db";
import { ensureEventsProfileColumn } from "@/lib/profile";

export type LinkStat = { key: string; label: string; kind: string; views: number; clicks: number };

/** Truncation keeps an index-friendly key and avoids unbounded row data. */
const clean = (value: string, max: number) => value.replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Records one analytics event. Failures are swallowed: a dropped metric must
 * never break the visitor's page, and a missing table on a fresh install
 * should degrade quietly instead of erroring every request.
 */
export async function trackEvent(input: { profileKey?: string; linkKey?: string; linkTitle?: string; kind?: string; event: string }): Promise<void> {
  try {
    const pool = getPool();
    await ensureEventsProfileColumn();
    await pool.execute(
      "INSERT INTO link_events (profile_key, link_key, link_title, kind, event, day) VALUES (?, ?, ?, ?, ?, CURDATE())",
      [
        input.profileKey || "default",
        clean(input.linkKey ?? "", 120),
        clean(input.linkTitle ?? "", 120),
        clean(input.kind ?? "link", 20),
        clean(input.event, 120),
      ],
    );
  } catch {
    // Analytics must never surface an error to a visitor.
  }
}

export async function getStats(days: number, profileKey = "default"): Promise<{ totals: { views: number; clicks: number }; contacts: { calls: number; whatsapp: number }; links: LinkStat[] }> {
  const pool = getPool();
  await ensureEventsProfileColumn();
  const window = Math.min(Math.max(Number(days) || 30, 1), 365);
  const [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(
    `SELECT link_key, link_title, kind, event, COUNT(*) AS hits
       FROM link_events
      WHERE profile_key = ? AND day >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
      GROUP BY link_key, link_title, kind, event`,
    [profileKey, window],
  );

  const byKey = new Map<string, LinkStat>();
  let views = 0;
  let clicks = 0;
  const contacts = { calls: 0, whatsapp: 0 };

  for (const row of rows) {
    const key = String(row.link_key || "");
    const event = String(row.event || "");
    const hits = Number(row.hits) || 0;

    // Page views belong in the totals only; they are not a destination.
    if (key === "profile" && event === "view") { views += hits; continue; }

    const stat = byKey.get(key) ?? { key, label: String(row.link_title || ""), kind: String(row.kind || "link"), views: 0, clicks: 0 };
    if (event === "view") { stat.views += hits; views += hits; }
    else {
      stat.clicks += hits; clicks += hits;
      if (row.kind === "phone") contacts.calls += hits;
      if (row.kind === "whatsapp") contacts.whatsapp += hits;
    }
    byKey.set(key, stat);
  }

  return { totals: { views, clicks }, contacts, links: [...byKey.values()] };
}
