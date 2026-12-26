import { NextResponse } from "next/server";
import { findProfile, normalizeProfile, profileExists, profileKey, saveProfile, DEFAULT_PROFILE } from "@/lib/profile";
import { adminAuthorized } from "@/lib/upload";

export const runtime = "nodejs";

const pageFrom = (request: Request) => profileKey(new URL(request.url).searchParams.get("profile") ?? DEFAULT_PROFILE);

export async function GET(request: Request) {
  const profile = await findProfile(pageFrom(request));
  return profile ? NextResponse.json(profile) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function PUT(request: Request) {
  if (!await adminAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const page = pageFrom(request);
  // Saving never creates a page: a renamed or deleted client must not come back from an open tab.
  if (!page || (page !== DEFAULT_PROFILE && !await profileExists(page))) {
    return NextResponse.json({ error: "This page no longer exists. Reload the list." }, { status: 404 });
  }

  let parsed: unknown;
  try { parsed = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid profile JSON." }, { status: 400 }); }

  const input = parsed as Record<string, unknown>;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return NextResponse.json({ error: "Profile data must be a JSON object." }, { status: 400 });
  }
  if (typeof input.title !== "string" || !input.theme || typeof input.theme !== "object" || !Array.isArray(input.links) || !input.seo || typeof input.seo !== "object") {
    return NextResponse.json({ error: "Profile data must include title, theme, links, and seo." }, { status: 400 });
  }

  // The short address has its own route: an editor left open must not put an old one back.
  // normalizeProfile() clamps every field, so out-of-range values are corrected
  // rather than rejected; the sanitized result is what gets stored and echoed.
  try {
    const saved = await saveProfile(normalizeProfile({ ...input, address: (await findProfile(page))?.address }), page);
    return NextResponse.json({ profile: saved });
  } catch (error) {
    const message = error instanceof Error && (error as { code?: string }).code === "ER_DUP_ENTRY"
      ? "Could not save the profile."
      : "Could not save the profile to MySQL. Check the database connection.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
