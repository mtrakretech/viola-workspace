import "server-only";
import { getPool } from "@/lib/db";
import type { Profile } from "@/lib/defaults";
import { ensureEventsProfileColumn } from "@/lib/profile";

export const isMonth = (value: string | null): value is string => /^20\d\d-(0[1-9]|1[0-2])$/.test(value ?? "");

/** Last month in Iraq (UTC+3), as YYYY-MM. */
export function lastMonth(at = Date.now()): string {
  const now = new Date(at + 3 * 60 * 60 * 1000);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}

/** The message a client gets about one month of their page. `views` is 0 when there is nothing to tell. */
export async function monthSummary(slug: string, profile: Profile, month: string): Promise<{ title: string; body: string; views: number }> {
  await ensureEventsProfileColumn();
  const [rows] = await getPool().execute<import("mysql2").RowDataPacket[]>(
    `SELECT COALESCE(SUM(link_key = 'profile' AND event = 'view'), 0) AS views, COALESCE(SUM(link_key <> 'profile'), 0) AS taps,
            COALESCE(SUM(link_key <> 'profile' AND kind = 'phone'), 0) AS calls, COALESCE(SUM(link_key <> 'profile' AND kind = 'whatsapp'), 0) AS whatsapp
       FROM link_events WHERE profile_key = ? AND day >= ? AND day < DATE_ADD(?, INTERVAL 1 MONTH)`,
    [slug, `${month}-01`, `${month}-01`],
  );
  const count = (key: string) => Number(rows[0]?.[key]) || 0;
  const [year, number] = month.split("-").map(Number);
  // Braces would be read as a placeholder by the notification.
  const name = profile.title.replace(/[{}]/g, "");
  return {
    views: count("views"),
    title: "پوختەی مانگانەی Bio Link 📊",
    body: [
      `سڵاو {name} 👋 پوختەی مانگی ${number}/${year} بۆ پەڕەی ${name}:`,
      `👀 سەردانی پەڕە: ${count("views")}`,
      `🔗 کرتە لەسەر لینکەکان: ${count("taps")}`,
      `📞 پەیوەندی: ${count("calls")}`,
      `💬 واتسئاپ: ${count("whatsapp")}`,
    ].join("\n"),
  };
}
