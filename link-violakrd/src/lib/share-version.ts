import { createHash } from "node:crypto";
import type { Profile } from "@/lib/defaults";

/** Raise after a change to the design in share-image.tsx, so apps fetch the new picture. */
const DESIGN = 2;

/** Changes whenever the share picture would: apps keep a picture for as long as its address stays the same. */
export function shareVersion(p: Profile): string {
  const { typography, customFonts: _fonts, ...theme } = p.theme;
  const seen = [DESIGN, p.title, p.description, p.seo.title, p.seo.description, p.avatar, theme, typography.title, p.visibility.links,
    p.links.map(link => [link.title, Boolean(link.url), link.icon, link.enabled, link.place])];
  return createHash("sha1").update(JSON.stringify(seen)).digest("hex").slice(0, 10);
}
