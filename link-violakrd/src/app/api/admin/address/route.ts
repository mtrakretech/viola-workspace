import { NextResponse } from "next/server";
import { addressHost, addressProblem, cleanAddress } from "@/lib/address";
import { checkAddress } from "@/lib/address-check";
import { findProfile, listProfiles, profileKey, saveProfile } from "@/lib/profile";
import { adminAuthorized } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** { slug, name } gives a page a short address ("" takes it away); { slug } alone checks the present one again. */
export async function POST(request: Request) {
  if (!await adminAuthorized(request)) return bad("Unauthorized", 401);
  const input = await request.json().catch(() => null) as { slug?: unknown; name?: unknown } | null;
  const slug = typeof input?.slug === "string" ? profileKey(input.slug) : "";
  const profile = slug ? await findProfile(slug) : null;
  if (!input || !profile) return bad("This page no longer exists. Reload the list.", 404);

  const name = input.name === undefined ? profile.address?.name ?? "" : cleanAddress(input.name);
  if (!name) {
    if (profile.address) await saveProfile({ ...profile, address: undefined }, slug);
    return NextResponse.json({ address: null });
  }
  const problem = addressProblem(name);
  if (problem) return bad(problem);
  const other = (await listProfiles()).find(page => page.slug !== slug && page.address?.name === name);
  if (other) return bad(`${addressHost(name)} already opens ${other.title}.`, 409);
  const state = await checkAddress(name);
  if (state === "taken") return bad(`${addressHost(name)} already shows another website. Choose another name.`, 409);
  const address = { name, ready: state === "ready" };
  if (profile.address?.name !== name || profile.address.ready !== address.ready) await saveProfile({ ...profile, address }, slug);
  return NextResponse.json({ address });
}
