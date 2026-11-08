import { ImageResponse } from "next/og";
import { getProfile } from "@/lib/profile";

export const runtime = "nodejs";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/**
 * Must be dynamic. Without this Next prerenders the icon at build time, which
 * fails the build when the database is not reachable yet, and freezes the icon
 * so admin changes never reach it until the next deploy.
 */
export const dynamic = "force-dynamic";

/**
 * iOS ignores SVG favicons and the tab-icon PNG when adding a home-screen
 * shortcut, so it needs a real 180x180 PNG.
 */
export default async function AppleIcon() {
  const p = await getProfile();
  // Satori cannot rasterise SVG, so only a raster avatar is embedded.
  // Anything else falls back to the initial below rather than a blank box.

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex",
          alignItems: "center", justifyContent: "center",
          background: p.theme.panel,
        }}
      >
        {/* ponytail: monogram avoids remote image fetches; upload a favicon for custom artwork. */}
        {<span style={{ fontSize: 96, fontWeight: 700, color: p.theme.text, fontFamily: "serif" }}>
              {p.title.trim().charAt(0).toUpperCase() || "B"}
            </span>}
      </div>
    ),
    size,
  );
}
