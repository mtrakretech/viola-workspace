import { getProfile, } from "@/lib/profile";
import { renderShareCard } from "@/lib/share-card";

export const runtime = "nodejs";
export const alt = "Link preview";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Must be dynamic. Without this Next prerenders the share card at build time,
 * which fails the build when the database is not reachable yet, and freezes the
 * card so profile edits never reach shared previews until the next deploy.
 */
export const dynamic = "force-dynamic";

/**
 * Generated share image.
 *
 * Without this the admin has to hand-upload a 1200x630 PNG and get the format
 * right, and most social apps silently ignore SVG, WebP and GIF. This renders
 * a correct card from the profile itself, so previews are always right and
 * always up to date. If the admin uploads their own share image, page.tsx
 * points og:image at that instead and this is never requested.
 */
export default async function OpenGraphImage() {
  return renderShareCard(await getProfile());
}
