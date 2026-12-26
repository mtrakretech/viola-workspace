import { NextResponse } from "next/server";
import { findProfile, profileKey } from "@/lib/profile";
import { lastMonth, monthSummary } from "@/lib/summary";
import { adminAuthorized } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A look at the message for last month. Sends nothing. */
export async function GET(request: Request) {
  if (!await adminAuthorized()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const slug = profileKey(new URL(request.url).searchParams.get("profile") ?? "");
  const profile = slug ? await findProfile(slug) : null;
  if (!slug || !profile) return NextResponse.json({ error: "Unknown page." }, { status: 404 });
  return NextResponse.json(await monthSummary(slug, profile, lastMonth()), { headers: { "cache-control": "no-store" } });
}
