import { ImageResponse } from "next/og";
import { getProfile } from "@/lib/profile";

export const runtime = "nodejs";
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

/**
 * Must be dynamic. Without this Next prerenders the icon at build time, which
 * fails the build when the database is not reachable yet, and freezes the icon
 * so admin changes never reach it until the next deploy.
 */
export const dynamic = "force-dynamic";

/**
 * Fallback app icon, generated from the profile so it always matches the brand.
 * The file convention makes Next emit this on every route, including /admin.
 * When the admin sets their own tab icon, page.tsx overrides it for the public
 * profile and this remains the fallback everywhere else.
 */
export default async function Icon() {
  const p = await getProfile();
  // Satori cannot rasterise SVG, so only a raster avatar is embedded.
  // Anything else falls back to the initial below rather than a blank box.

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: p.theme.panel }}>
        {/* ponytail: monogram avoids remote image fetches; upload a favicon for custom artwork. */}
        {<span style={{ fontSize: 21, fontWeight: 700, color: p.theme.text, fontFamily: "serif" }}>
              {p.title.trim().charAt(0).toUpperCase() || "B"}
            </span>}
      </div>
    ),
    size,
  );
}
