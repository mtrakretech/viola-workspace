import { ImageResponse } from "next/og";
import { getProfile } from "@/lib/profile";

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
  const p = await getProfile();
  const links = p.links.filter(link => link.url && link.enabled !== false).slice(0, 4);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", gap: 28,
          background: p.theme.page, color: p.theme.text, padding: 70,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <div
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              width: 132, height: 132, borderRadius: 999,
              background: p.theme.avatarBg, color: p.theme.iconText,
              fontSize: 64, fontWeight: 700, fontFamily: "serif",
              border: `3px solid ${p.theme.cardBorder}`,
            }}
          >
            {p.title.trim().charAt(0).toUpperCase()}
          </div>
          <div style={{ display: "flex", fontSize: 74, fontWeight: 700, fontFamily: "serif", textAlign: "center", lineHeight: 1.1 }}>
            {p.title}
          </div>
          {p.description ? (
            <div style={{ display: "flex", maxWidth: 860, fontSize: 32, color: p.theme.muted, textAlign: "center", lineHeight: 1.4 }}>
              {p.description.slice(0, 150)}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
          {links.map(link => (
            <div
              key={link.title}
              style={{
                display: "flex", alignItems: "center", gap: 12,
                padding: "16px 26px", borderRadius: 18,
                background: p.theme.button, border: `2px solid ${p.theme.line}`,
                color: p.theme.text, fontSize: 26,
              }}
            >
              <div style={{ display: "flex", width: 16, height: 16, borderRadius: 999, background: p.theme.accent }} />
              {link.title.length > 30 ? `${link.title.slice(0, 30)}…` : link.title}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
