import { NextResponse } from "next/server";
import { adminAuthorized } from "@/lib/upload";
import { createProfile, deleteProfile, listProfiles, profileExists, renameProfile, slugProblem, toSlug, DEFAULT_PROFILE } from "@/lib/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function body(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value = await request.json();
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}

const isDuplicate = (error: unknown) => (error as { code?: string } | null)?.code === "ER_DUP_ENTRY";

export async function GET() {
  if (!await adminAuthorized()) return unauthorized();
  return NextResponse.json({ profiles: await listProfiles() });
}

/** Creates a client page: { title, slug }, plus { clientId, avatar, favicon, theme } when made from a Workspace client. */
export async function POST(request: Request) {
  if (!await adminAuthorized(request)) return unauthorized();
  const input = await body(request);
  if (!input) return bad("Invalid request.");
  const title = String(input.title ?? "").trim();
  if (!title) return bad("Add the client's name.");
  const slug = toSlug(input.slug || title);
  const problem = slugProblem(slug);
  if (problem) return bad(problem);
  if (await profileExists(slug)) return bad("That URL is already used by another page.", 409);
  try {
    await createProfile(slug, title, input);
  } catch (error) {
    return isDuplicate(error) ? bad("That URL is already used by another page.", 409) : bad("Could not create the page.", 503);
  }
  return NextResponse.json({ slug });
}

/** Changes a client page's URL: { from, to }. */
export async function PATCH(request: Request) {
  if (!await adminAuthorized(request)) return unauthorized();
  const input = await body(request);
  if (!input) return bad("Invalid request.");
  const from = String(input.from ?? "");
  const to = toSlug(input.to);
  if (from === DEFAULT_PROFILE) return bad("The agency page always lives at the main address.");
  const problem = slugProblem(to);
  if (problem) return bad(problem);
  if (to === from) return NextResponse.json({ slug: to });
  if (await profileExists(to)) return bad("That URL is already used by another page.", 409);
  try {
    await renameProfile(from, to);
  } catch (error) {
    if ((error as { code?: string }).code === "NOT_FOUND") return bad("This page no longer exists.", 404);
    return isDuplicate(error) ? bad("That URL is already used by another page.", 409) : bad("Could not change the URL.", 503);
  }
  return NextResponse.json({ slug: to });
}

/** Deletes a client page and its analytics: { slug }. */
export async function DELETE(request: Request) {
  if (!await adminAuthorized(request)) return unauthorized();
  const input = await body(request);
  const slug = String(input?.slug ?? "");
  if (!slug || slug === DEFAULT_PROFILE) return bad("The agency page cannot be deleted.");
  await deleteProfile(slug);
  return NextResponse.json({ ok: true });
}
