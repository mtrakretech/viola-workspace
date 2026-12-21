import { NextResponse } from "next/server";
import { findProfile, profileKey } from "@/lib/profile";
import { trackEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public beacon endpoint.
 *
 * Called with `sendBeacon` on page load and on each link tap, so it must never
 * require auth and must never slow the visitor down. Only an opaque key and a
 * label are accepted: no IP, user agent, or referrer is stored.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ ok: false }, { status: 400 });

  const key = typeof body.key === "string" ? body.key.slice(0, 120) : "";
  if (!key) return NextResponse.json({ ok: false }, { status: 400 });

  const page = profileKey(typeof body.profile === "string" ? body.profile : "default");
  const profile = await findProfile(page);
  if (!profile) return NextResponse.json({ ok: false }, { status: 404 });

  // Resolve the label server-side so a caller cannot invent arbitrary text.
  if (key === "profile") {
    await trackEvent({ linkKey: "profile", linkTitle: profile.title, kind: "view", event: "view", profileKey: page });
    return NextResponse.json({ ok: true });
  }

  const link = profile.visibility.links && key.startsWith("id-") ? profile.links.find(link => `id-${link.id}` === key) : undefined;
  if (!link || !link.url || link.enabled === false) return NextResponse.json({ ok: false }, { status: 400 });

  await trackEvent({ linkKey: key, linkTitle: link.title, kind: link.kind || "link", event: link.title, profileKey: page });
  return NextResponse.json({ ok: true });
}
