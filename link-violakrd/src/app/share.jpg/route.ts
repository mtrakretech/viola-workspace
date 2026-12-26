import { DEFAULT_PROFILE, getProfile } from "@/lib/profile";
import { shareResponse } from "@/lib/share-image";

export const runtime = "nodejs";
/** Drawn from the saved page on request, so edits reach shared links without a deploy. */
export const dynamic = "force-dynamic";

export async function GET() { return shareResponse(await getProfile(), DEFAULT_PROFILE); }
