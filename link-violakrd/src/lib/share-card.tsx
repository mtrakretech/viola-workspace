import { ImageResponse } from "next/og";
import type { Profile } from "@/lib/profile";

export function renderShareCard(p: Profile) {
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
    { width: 1200, height: 630 },
  );
}
