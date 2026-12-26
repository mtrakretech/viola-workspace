import { NextResponse } from "next/server";
import { calendarTicket } from "@/lib/client-logos";
import { findProfile, listProfiles } from "@/lib/profile";
import { isMonth, monthSummary } from "@/lib/summary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** For the Calendar's monthly job only: the messages of pages whose switch is on. */
export async function GET(request: Request) {
  if (!await calendarTicket(request.headers.get("x-bio-ticket"))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const month = new URL(request.url).searchParams.get("month");
  if (!isMonth(month)) return NextResponse.json({ error: "Unknown month." }, { status: 422 });
  const pages = [];
  for (const { slug } of await listProfiles()) {
    const profile = slug === "default" ? null : await findProfile(slug);
    if (!profile?.visibility.monthlySummary || !profile.clientId) continue;
    const { views, ...message } = await monthSummary(slug, profile, month);
    // A month without a single visit is not worth a message.
    if (views) pages.push({ slug, clientId: profile.clientId, ...message });
  }
  return NextResponse.json({ pages }, { headers: { "cache-control": "no-store" } });
}
