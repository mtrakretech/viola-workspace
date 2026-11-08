import { NextResponse } from "next/server";
import { getProfile, normalizeProfile, saveProfile } from "@/lib/profile";
import { adminAuthorized } from "@/lib/upload";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await getProfile());
}

export async function PUT(request: Request) {
  if (!await adminAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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

  // normalizeProfile() clamps every field, so out-of-range values are corrected
  // rather than rejected; the sanitized result is what gets stored and echoed.
  try {
    const saved = await saveProfile(normalizeProfile(input));
    return NextResponse.json({ profile: saved });
  } catch (error) {
    const message = error instanceof Error && (error as { code?: string }).code === "ER_DUP_ENTRY"
      ? "Could not save the profile."
      : "Could not save the profile to MySQL. Check the database connection.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
