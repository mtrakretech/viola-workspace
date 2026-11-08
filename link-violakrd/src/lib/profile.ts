import "server-only";
import { getPool } from "@/lib/db";
import { randomUUID } from "node:crypto";
import { buildLinkUrl, isIconPreset, isLinkKind, linkKindMeta, safeImageSource, safeLinkUrl } from "@/lib/media";
import { emptyTextStyle, legacyRoleFor, legacyRoleFont, textElements, initial, type CustomFont, type FontFormat, type LegacyRole, type Link, type Profile, type ProfileTheme, type TextStyle, type Typography } from "@/lib/defaults";

export type { CustomFont, FontFormat, Link, Profile, ProfileTheme, TextStyle, Typography } from "@/lib/defaults";
export type { ColorKey, TextElementKey } from "@/lib/defaults";
export { iconPresets, linkKinds, buildLinkUrl, safeImageSource, safeLinkUrl } from "@/lib/media";
export { initial };

/* ------------------------------------------------------------------ *
 * Normalisation
 *
 * Everything read from MySQL or sent by the admin passes through
 * normalizeProfile(). The stored JSON is untrusted input: it may be
 * hand-edited, written by an older version of the app, or simply
 * corrupt. Normalising on both read *and* write means a bad value can
 * never reach the CSS custom properties or the metadata renderer.
 * ------------------------------------------------------------------ */

const colorPattern = /^(?:#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla)\([\d\s.,%/+-]*\)|[a-z]{3,24})$/i;

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function color(value: unknown, fallback: string): string {
  const candidate = typeof value === "string" ? value.trim().slice(0, 60) : "";
  return colorPattern.test(candidate) ? candidate : fallback;
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

/**
 * Distinguishes "key not present" from "explicitly cleared". A missing image
 * key falls back to the built-in asset, while an empty string is respected so
 * the admin can genuinely remove an image.
 */
function withDefault(value: unknown, fallback: string): string {
  if (value === undefined || value === null) return fallback;
  return safeImageSource(value, 2048);
}

function normalizeFonts(value: unknown): CustomFont[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.slice(0, 30).flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const raw = item as Record<string, unknown>;
    const family = str(raw.family, 60).replace(/[^a-zA-Z0-9 _-]/g, "").trim();
    if (!family) return [];
    const id = str(raw.id, 64) || randomUUID();
    if (seen.has(id)) return [];
    seen.add(id);
    const format = String(raw.format);
    return [{
      id,
      family,
      src: str(raw.src, 2048).trim(),
      format: (["woff2", "woff", "ttf", "otf"] as string[]).includes(format) ? (format as FontFormat) : "woff2",
      weight: /^(100 900|[1-9]00)$/.test(String(raw.weight)) ? String(raw.weight) : "400",
      style: raw.style === "italic" ? "italic" : "normal",
    }];
  });
}

/**
 * Assets that were renamed or removed after profiles had already been saved.
 *
 * Stored values keep the old filename, so every reference to a file that no
 * longer exists would silently 404: a missing avatar renders as a broken image,
 * and a missing favicon leaves the browser tab blank. Rewriting on read means
 * existing profiles follow the rename with no manual fix and no data migration.
 */
const RENAMED_ASSETS: Record<string, string> = {
  "/zofia-mark.svg": "/brand-mark.svg",
};

const currentAsset = (value: string): string =>
  Object.entries(RENAMED_ASSETS).reduce((acc, [from, to]) => acc.split(from).join(to), value);

function normalizeLinks(value: unknown): Link[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.slice(0, 60).flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const raw = item as Record<string, unknown>;
    const title = str(raw.title, 120).trim();
    // Rows saved before link kinds only stored `url`; those become plain links.
    const kind = isLinkKind(raw.kind) ? raw.kind : "link";
    const rawValue = str(raw.value, 2048).trim();
    const url = buildLinkUrl(kind, rawValue || str(raw.url, 2048));
    if (!url && !title) return [];
    const subtitle = str(raw.subtitle, 200).trim();
    const icon = currentAsset(str(raw.icon, 300).trim());
    // An icon is either a known preset glyph or a safe image source.
    const iconValue = isIconPreset(icon) || safeImageSource(icon, 300) ? icon : "";
    let id = typeof raw.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(raw.id) ? raw.id : `legacy-${index}`;
    if (seen.has(id)) id = randomUUID();
    seen.add(id);
    return [{
      id,
      title: title || "Untitled link",
      ...(subtitle ? { subtitle } : {}),
      kind,
      value: rawValue || url,
      url,
      icon: iconValue || linkKindMeta(kind).icon,
      enabled: raw.enabled !== false,
    }];
  });
}

function clampUnit(value: unknown, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed === 0) return 0;
  return Math.min(max, Math.max(min, Math.round(parsed * 100) / 100));
}

/**
 * Accepts both the current per-element typography and the original four global
 * roles. A profile saved before per-element control keeps its fonts: the old
 * roles are mapped onto every element that used to share them.
 */
function normalizeTypography(value: unknown, families: string[]): Typography {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const isLegacy = "body" in raw || "headings" in raw || "links" in raw || "interface" in raw;

  const resolveFamily = (candidate: unknown): string => {
    const family = str(candidate, 60).trim();
    if (family === "sans" || family === "serif") return family;
    return families.includes(family) ? family : "";
  };

  type Role = LegacyRole;
  const legacyRoles = raw as Record<Role, unknown>;
  const legacy = (role: Role) =>
    resolveFamily(isLegacy ? legacyRoles[role] : undefined) || legacyRoleFont[role];

  const readStyle = (source: Record<string, unknown> | undefined, fallbackFont: string): TextStyle => ({
    font: resolveFamily(source?.font) || fallbackFont,
    size: clampUnit(source?.size, 6, 90),
    weight: clampUnit(source?.weight, 100, 900),
    letterSpacing: clampUnit(source?.letterSpacing, -0.2, 1),
    lineHeight: clampUnit(source?.lineHeight, 0.5, 3),
    uppercase: source?.uppercase === true,
  });

  const typography = {} as Typography;
  for (const { key } of textElements) {
    const source = isLegacy ? undefined : (raw[key] as Record<string, unknown> | undefined);
    typography[key] = source && typeof source === "object"
      ? readStyle(source, legacy(legacyRoleFor[key]))
      : { ...emptyTextStyle(legacy(legacyRoleFor[key])) };
  }
  return typography;
}

export function normalizeProfile(input: unknown): Profile {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const rawTheme = (raw.theme && typeof raw.theme === "object" ? raw.theme : {}) as Record<string, unknown>;
  const rawSeo = (raw.seo && typeof raw.seo === "object" ? raw.seo : {}) as Record<string, unknown>;

  const customFonts = normalizeFonts(rawTheme.customFonts);
  const families = [...new Set(customFonts.map(font => font.family))];

  const theme: ProfileTheme = {
    page: color(rawTheme.page, initial.theme.page),
    panel: color(rawTheme.panel, initial.theme.panel),
    button: color(rawTheme.button, initial.theme.button),
    text: color(rawTheme.text, initial.theme.text),
    muted: color(rawTheme.muted, initial.theme.muted),
    accent: color(rawTheme.accent, initial.theme.accent),
    line: color(rawTheme.line, initial.theme.line),
    iconBg: color(rawTheme.iconBg, initial.theme.iconBg),
    iconText: color(rawTheme.iconText, initial.theme.iconText),
    accentSoft: color(rawTheme.accentSoft, initial.theme.accentSoft),
    avatarBg: color(rawTheme.avatarBg, initial.theme.avatarBg),
    cardBorder: color(rawTheme.cardBorder, initial.theme.cardBorder),
    glow1: color(rawTheme.glow1, initial.theme.glow1),
    glow2: color(rawTheme.glow2, initial.theme.glow2),
    browserTheme: color(rawTheme.browserTheme, initial.theme.browserTheme),
    radius: clamp(rawTheme.radius, 0, 64, initial.theme.radius),
    width: clamp(rawTheme.width, 300, 900, initial.theme.width),
    linkRadius: clamp(rawTheme.linkRadius, 0, 48, initial.theme.linkRadius),
    shadow: clamp(rawTheme.shadow, 0, 100, initial.theme.shadow),
    deco: rawTheme.deco !== false,
    customFonts,
    typography: normalizeTypography(rawTheme.typography, families),
  };

  return {
    language: raw.language === "ar" || raw.language === "ckb" ? raw.language : "en",
    title: str(raw.title, 120).trim() || initial.title,
    description: str(raw.description, 400),
    avatar: currentAsset(withDefault(raw.avatar, initial.avatar)),
    copy: {
      brandName: str((raw.copy as Record<string, unknown> | undefined)?.brandName ?? initial.copy.brandName, 120),
      brandTag: str((raw.copy as Record<string, unknown> | undefined)?.brandTag ?? initial.copy.brandTag, 100),
      kicker: str((raw.copy as Record<string, unknown> | undefined)?.kicker ?? initial.copy.kicker, 100),
      sectionTitle: str((raw.copy as Record<string, unknown> | undefined)?.sectionTitle ?? initial.copy.sectionTitle, 100),
      linkCountSuffix: str((raw.copy as Record<string, unknown> | undefined)?.linkCountSuffix ?? initial.copy.linkCountSuffix, 32),
      footerText: str((raw.copy as Record<string, unknown> | undefined)?.footerText ?? initial.copy.footerText, 160),
      footerBrand: str((raw.copy as Record<string, unknown> | undefined)?.footerBrand ?? initial.copy.footerBrand, 120),
      emptyLinks: str((raw.copy as Record<string, unknown> | undefined)?.emptyLinks ?? initial.copy.emptyLinks, 160),
    },
    visibility: {
      brand: (raw.visibility as Record<string, unknown> | undefined)?.brand !== false,
      brandTag: (raw.visibility as Record<string, unknown> | undefined)?.brandTag !== false,
      shareButton: (raw.visibility as Record<string, unknown> | undefined)?.shareButton !== false,
      avatar: (raw.visibility as Record<string, unknown> | undefined)?.avatar !== false,
      title: (raw.visibility as Record<string, unknown> | undefined)?.title !== false,
      kicker: (raw.visibility as Record<string, unknown> | undefined)?.kicker !== false,
      bio: (raw.visibility as Record<string, unknown> | undefined)?.bio !== false,
      links: (raw.visibility as Record<string, unknown> | undefined)?.links !== false,
      linksHeading: (raw.visibility as Record<string, unknown> | undefined)?.linksHeading !== false,
      linkCount: (raw.visibility as Record<string, unknown> | undefined)?.linkCount !== false,
      emptyLinks: (raw.visibility as Record<string, unknown> | undefined)?.emptyLinks !== false,
      footer: (raw.visibility as Record<string, unknown> | undefined)?.footer !== false,
      footerRule: (raw.visibility as Record<string, unknown> | undefined)?.footerRule !== false,
      footerBrand: (raw.visibility as Record<string, unknown> | undefined)?.footerBrand !== false,
    },
    theme,
    seo: {
      title: str(rawSeo.title, 120).trim() || initial.seo.title,
      description: str(rawSeo.description, 320),
      image: currentAsset(withDefault(rawSeo.image, initial.seo.image)),
      favicon: currentAsset(withDefault(rawSeo.favicon, initial.seo.favicon)),
      keywords: str(rawSeo.keywords, 400),
    },
    links: normalizeLinks(raw.links),
  };
}

/* ------------------------------------------------------------------ *
 * Persistence
 * ------------------------------------------------------------------ */

const PROFILES_TABLE = `CREATE TABLE IF NOT EXISTS profiles (
  profile_key VARCHAR(64) NOT NULL PRIMARY KEY,
  profile_data JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const EVENTS_TABLE = `CREATE TABLE IF NOT EXISTS link_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  link_key VARCHAR(120) NOT NULL,
  link_title VARCHAR(120) NOT NULL DEFAULT '',
  kind VARCHAR(20) NOT NULL DEFAULT 'link',
  event VARCHAR(120) NOT NULL,
  day DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY link_events_day (day),
  KEY link_events_event (event)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const isMissingTable = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: string }).code === "ER_NO_SUCH_TABLE";

/** Runs at most once per process, and only when a table is genuinely absent. */
let schemaReady: Promise<void> | null = null;
async function ensureSchema(): Promise<void> {
  schemaReady ??= (async () => {
    const pool = getPool();
    await pool.query(PROFILES_TABLE);
    await pool.query(EVENTS_TABLE);
  })().catch(error => {
    schemaReady = null; // allow a retry on the next request
    throw error;
  });
  return schemaReady;
}

const SELECT_PROFILE = "SELECT profile_data FROM profiles WHERE profile_key = ? LIMIT 1";

export async function getProfile(): Promise<Profile> {
  const pool = getPool();

  // A fresh deployment has no tables yet. Creating them on first touch means
  // the app works as soon as it is pointed at an empty database, instead of
  // failing until someone imports db/*.sql by hand.
  let rows: import("mysql2").RowDataPacket[];
  try {
    [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(SELECT_PROFILE, ["default"]);
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    await ensureSchema();
    [rows] = await pool.execute<import("mysql2").RowDataPacket[]>(SELECT_PROFILE, ["default"]);
  }

  if (rows.length) {
    const value = rows[0].profile_data;
    let parsed: unknown = value;
    if (typeof value === "string") {
      try { parsed = JSON.parse(value); }
      catch { parsed = null; } // corrupt JSON must not take the public page down
    }
    const normalized = normalizeProfile(parsed);
    if (parsed && typeof parsed === "object" && Array.isArray((parsed as Profile).links) && (parsed as Profile).links.some(link => !link.id)) {
      await saveProfile(normalized);
    }
    return normalized;
  }

  // First run: seed the row. A read-only replica should still render the page.
  try { await saveProfile(initial); }
  catch { /* fall through to defaults */ }
  return normalizeProfile(initial);
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const normalized = normalizeProfile(profile);
  const pool = getPool();
  await pool.execute(
    "INSERT INTO profiles (profile_key, profile_data) VALUES (?, ?) ON DUPLICATE KEY UPDATE profile_data = VALUES(profile_data)",
    ["default", JSON.stringify(normalized)],
  );
  return normalized;
}
