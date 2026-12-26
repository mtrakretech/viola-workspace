import { DEFAULT_PROFILE, findProfile, profileKey } from "@/lib/profile";
import { shareResponse } from "@/lib/share-image";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = profileKey((await params).slug);
  const profile = slug && slug !== DEFAULT_PROFILE ? await findProfile(slug) : null;
  return profile ? shareResponse(profile, slug) : new Response("Not found", { status: 404 });
}
