import type { PageAddress } from "./address";
import type { Hours, SpecialDay } from "./hours";
/**
 * Profile shape, defaults and the labels used by the admin editor.
 * Client-safe: no database, no `server-only`.
 */

export type Link = {
  id?: string;
  title: string; subtitle?: string;
  /** What the row is: a web link, a phone number, a WhatsApp chat, and so on. */
  kind: string;
  /** The natural value the admin typed, e.g. a phone number. */
  value: string;
  /** Derived from kind + value; never trusted as raw input. */
  url: string;
  icon: string;
  enabled?: boolean;
  /** "button" is a full row; "icon" is a small round icon under the name. */
  place?: "button" | "icon";
};

export type FontFormat = "woff2" | "woff" | "ttf" | "otf";
export type CustomFont = { id: string; family: string; src: string; format: FontFormat; weight: string; style: "normal" | "italic" };

/** Per-element type settings. A zero/empty value means "inherit the default". */
export type TextStyle = {
  font: string;
  size: number;
  weight: number;
  letterSpacing: number;
  lineHeight: number;
  uppercase: boolean;
};

export const textElements = [
  { key: "brand", label: "Brand name", description: "The name in the top-left corner." },
  { key: "brandTag", label: "Brand tagline", description: "The small line under the brand name." },
  { key: "footerBrand", label: "Footer brand", description: "The profile name in the footer." },
  { key: "title", label: "Profile title", description: "The large name under your photo." },
  { key: "kicker", label: "Welcome label", description: "The small WELCOME IN text." },
  { key: "bio", label: "Bio paragraph", description: "Your short description under the title." },
  { key: "sectionTitle", label: "Section heading", description: "The Find us here heading." },
  { key: "linkCount", label: "Link counter", description: "The 04 LINKS badge." },
  { key: "linkTitle", label: "Link title", description: "The name on each link card." },
  { key: "linkSubtitle", label: "Link description", description: "The second line on each link card." },
  { key: "footer", label: "Footer text", description: "The closing line at the bottom." },
  { key: "emptyLinks", label: "Empty links message", description: "Shown when there are no valid visible links." },
] as const;

export type TextElementKey = (typeof textElements)[number]["key"];

export type Typography = Record<TextElementKey, TextStyle>;

export const emptyTextStyle = (font: string): TextStyle => ({
  font, size: 0, weight: 0, letterSpacing: 0, lineHeight: 0, uppercase: false,
});

/**
 * Which of the four original global roles seeded each element. Existing saved
 * profiles still use `body` / `headings` / `links` / `interface`, so they map
 * onto the per-element defaults here instead of losing their typography.
 */
export type LegacyRole = "body" | "headings" | "links" | "interface";

export const legacyRoleFor: Record<TextElementKey, LegacyRole> = {
  brand: "headings",
  brandTag: "interface",
  footerBrand: "headings",
  title: "headings",
  kicker: "interface",
  bio: "body",
  sectionTitle: "headings",
  linkCount: "interface",
  linkTitle: "links",
  linkSubtitle: "interface",
  footer: "headings",
  emptyLinks: "body",
};

/** The built-in family each original global role pointed at. */
export const legacyRoleFont: Record<LegacyRole, string> = {
  body: "sans",
  headings: "serif",
  links: "sans",
  interface: "sans",
};

export const defaultTypography = (): Typography =>
  Object.fromEntries(
    textElements.map(({ key }) => [key, emptyTextStyle(legacyRoleFont[legacyRoleFor[key]])]),
  ) as Typography;

/** Every choice the editor offers; the server accepts only these ids. */
export const layoutChoices = {
  cardStyle: ["floating", "sheet"],
  brandStyle: ["name", "logo", "viola"],
  linkLayout: ["classic", "center", "grid", "text"],
  linkAction: ["arrow", "menu", "none"],
  avatarShape: ["circle", "rounded", "square"],
  avatarFit: ["cover", "contain"],
} as const;
export type CardStyle = (typeof layoutChoices.cardStyle)[number];
export type BrandStyle = (typeof layoutChoices.brandStyle)[number];
export type LinkLayout = (typeof layoutChoices.linkLayout)[number];
export type LinkAction = (typeof layoutChoices.linkAction)[number];
export type AvatarShape = (typeof layoutChoices.avatarShape)[number];
export type AvatarFit = (typeof layoutChoices.avatarFit)[number];

/** Fonts that ship with the app, besides the ones a page uploads. */
export const builtInFonts = [
  { id: "sans", label: "DM Sans", stack: "'DM Sans', Arial, sans-serif" },
  { id: "albert", label: "Albert Sans", stack: "'Albert Sans', 'DM Sans', Arial, sans-serif" },
  { id: "serif", label: "Playfair Display", stack: "'Playfair Display', Georgia, serif" },
] as const;

/**
 * Photos fill their frame. Logos on a transparent background (PNG, SVG) keep
 * a little room so a round frame never cuts them.
 */
export const defaultAvatarFit = (src: string): AvatarFit => /\.(png|svg)(\?|#|$)/i.test(src) ? "contain" : "cover";

export type ProfileTheme = {
  page: string; panel: string; button: string;
  text: string; muted: string; accent: string;
  line: string; iconBg: string; iconText: string; accentSoft: string;
  avatarBg: string; cardBorder: string; glow1: string; glow2: string;
  browserTheme: string;
  radius: number; width: number; linkRadius: number; shadow: number;
  deco: boolean;
  topButton: string; topButtonText: string;
  /** Page layout. The defaults reproduce the look pages had before these options existed. */
  cardStyle: CardStyle; glow: boolean; brandStyle: BrandStyle;
  linkLayout: LinkLayout; linkAction: LinkAction;
  linkHeight: number; linkGap: number; linkBorder: boolean;
  iconSize: number; iconTile: boolean;
  avatarShape: AvatarShape; avatarSize: number; avatarFit: AvatarFit; avatarRing: boolean;
  customFonts: CustomFont[];
  typography: Typography;
};

export type Profile = {
  language?: "en" | "ckb" | "ar";
  /** The Workspace client this page was made for. */
  clientId?: string;
  /** Short address, like zofia.violakrd.com. Changed only through /api/admin/address. */
  address?: PageAddress;
  /** Opening hours for the "Open now" line; missing when it is off. */
  hours?: Hours;
  /** Dates with other hours, like Eid. */
  specialDays?: SpecialDay[];
  title: string; description: string; avatar: string;
  copy: {
    brandName: string; brandTag: string; kicker: string; sectionTitle: string;
    linkCountSuffix: string; footerText: string; footerBrand: string; /** Opening hours, a phone number… at the bottom of the card. */ bottomLine: string; emptyLinks: string;
  };
  visibility: {
    brand: boolean; brandTag: boolean; shareButton: boolean; avatar: boolean; title: boolean;
    kicker: boolean; bio: boolean; links: boolean; linksHeading: boolean; linkCount: boolean; emptyLinks: boolean;
    footer: boolean; footerRule: boolean; footerBrand: boolean;
    /** Tapping "Open now" shows the week. */ hoursWeek: boolean;
    /** Insights counts calls and WhatsApp on their own. */ contactStats: boolean;
    /** Sends the client last month's numbers. Off until somebody turns it on. */ monthlySummary: boolean;
    /** "Developed by Viola Agency" at the bottom of the page. */ madeBy: boolean;
  };
  theme: ProfileTheme;
  seo: { title: string; description: string; image: string; favicon: string; keywords: string };
  links: Link[];
};

/**
 * Seed for an empty database. Deliberately generic: no real brand, no real
 * handles and no real addresses, because these values get written to MySQL the
 * first time the app touches a fresh database and would otherwise be published
 * as if they were the owner's own details.
 *
 * The SEO block starts empty on purpose. Metadata falls back to the profile
 * title and description, so an empty block can never leak placeholder branding
 * into a shared link preview.
 */
export const initial: Profile = {
  title: "Your Name",
  description: "",
  avatar: "/brand-mark.svg",
  copy: {
    brandName: "",
    brandTag: "THE OFFICIAL PAGE",
    kicker: "WELCOME IN",
    sectionTitle: "Find us here",
    linkCountSuffix: "LINKS",
    footerText: "GOOD THINGS START WITH A HELLO",
    footerBrand: "",
    bottomLine: "",
    emptyLinks: "No links are published yet. Check back soon.",
  },
  visibility: {
    brand: true, brandTag: true, shareButton: true, avatar: true, title: true,
    kicker: true, bio: true, links: true, linksHeading: true, linkCount: true, emptyLinks: true,
    footer: true, footerRule: true, footerBrand: true, hoursWeek: true, contactStats: true, monthlySummary: false, madeBy: true,
  },
  theme: {
    page: "#e6dbce", panel: "#faf6f0", button: "#fffdf9",
    text: "#302820", muted: "#83796f", accent: "#8d5b3d",
    line: "#e9dfd4", iconBg: "#f2e9df", iconText: "#8d5b3d", accentSoft: "#f4ece3",
    avatarBg: "#f1e5d8", cardBorder: "#ffffff", glow1: "#f5ede3", glow2: "#d5c2af",
    browserTheme: "#8d5b3d",
    radius: 38, width: 537, linkRadius: 17, shadow: 42, deco: true,
    topButton: "#fffdf9", topButtonText: "#302820",
    cardStyle: "floating", glow: true, brandStyle: "name",
    linkLayout: "classic", linkAction: "arrow", linkHeight: 70, linkGap: 10, linkBorder: true,
    iconSize: 44, iconTile: true,
    avatarShape: "circle", avatarSize: 112, avatarFit: "contain", avatarRing: true,
    customFonts: [],
    typography: defaultTypography(),
  },
  seo: {
    title: "",
    description: "",
    image: "",
    favicon: "",
    keywords: "",
  },
  links: [
    { title: "Instagram", subtitle: "Daily updates", kind: "link", value: "https://instagram.com/yourhandle", url: "https://instagram.com/yourhandle", icon: "instagram", enabled: true },
    { title: "WhatsApp", subtitle: "Message us", kind: "whatsapp", value: "000000000000", url: "https://wa.me/000000000000", icon: "whatsapp", enabled: true },
    { title: "Find us", subtitle: "Visit in person", kind: "maps", value: "Your business name, street, city", url: "https://www.google.com/maps/search/?api=1&query=Your%20business%20name%2C%20street%2C%20city", icon: "location", enabled: true },
  ],
};

export type ColorKey = keyof Pick<ProfileTheme,
  "page" | "panel" | "button" | "text" | "muted" | "accent" |
  "line" | "iconBg" | "iconText" | "accentSoft" | "avatarBg" |
  "cardBorder" | "glow1" | "glow2" | "browserTheme" | "topButton" | "topButtonText">;

type ColorLabel = { key: ColorKey; label: string; description: string };

/** Grouped so the appearance panel reads as surfaces → text → details. */
export const colorGroups: { title: string; hint: string; colors: ColorLabel[] }[] = [
  {
    title: "Surfaces",
    hint: "The three large background areas.",
    colors: [
      { key: "page", label: "Page background", description: "Everything around your profile card." },
      { key: "panel", label: "Profile surface", description: "The card that holds your details." },
      { key: "button", label: "Link card", description: "The surface behind each link row." },
    ],
  },
  {
    title: "Text & icons",
    hint: "Everything that draws the eye.",
    colors: [
      { key: "text", label: "Main text", description: "Your name and link titles." },
      { key: "muted", label: "Secondary text", description: "Descriptions, counters, and footer." },
      { key: "accent", label: "Accent", description: "Highlights, focus rings, and the status dot." },
      { key: "iconText", label: "Icon colour", description: "The glyph inside each link icon tile." },
    ],
  },
  {
    title: "Details",
    hint: "Borders, tiles and outlines.",
    colors: [
      { key: "line", label: "Border colour", description: "Dividers, link outlines, and the avatar ring." },
      { key: "iconBg", label: "Icon tile", description: "The rounded square behind each link icon." },
      { key: "accentSoft", label: "Soft accent", description: "Chip and hover fills, such as the arrow button." },
      { key: "avatarBg", label: "Avatar backdrop", description: "The circle behind your photo." },
      { key: "topButton", label: "Top buttons", description: "The logo and share buttons in the corners." },
      { key: "topButtonText", label: "Top button icons", description: "The share icon inside its button." },
      { key: "cardBorder", label: "Card outline", description: "The hairline around the profile card." },
    ],
  },
  {
    title: "Background glow",
    hint: "The two soft light spots behind the card.",
    colors: [
      { key: "glow1", label: "Glow — top left", description: "First radial highlight." },
      { key: "glow2", label: "Glow — bottom right", description: "Second radial highlight." },
    ],
  },
];

export const fileTypesNote = "SVG, PNG, JPG, JFIF, WEBP, GIF, AVIF, APNG, ICO, BMP · up to 10 MB";
export const imageAccept = ".svg,.png,.jpg,.jpeg,.jfif,.webp,.gif,.avif,.apng,.ico,.bmp,image/svg+xml,image/png,image/jpeg,image/webp,image/gif,image/avif,image/x-icon,image/bmp";

/* ------------------------------------------------------------------ *
 * One-tap looks for the editor. Applying one only changes the values it
 * lists; links, photo and texts always stay.
 * ------------------------------------------------------------------ */

type Palette = Pick<ProfileTheme, ColorKey>;
const palette = (page: string, panel: string, button: string, text: string, muted: string, accent: string, soft: string, line: string, top = button): Palette => ({
  page, panel, button, text, muted, accent, line, iconText: text, iconBg: soft, accentSoft: soft, avatarBg: soft,
  cardBorder: panel, glow1: panel, glow2: soft, browserTheme: panel, topButton: top, topButtonText: text,
});

export const colorThemes: { id: string; label: string; colors: Palette }[] = [
  { id: "cream", label: "Soft cream", colors: { ...palette("#b4aaa4", "#fff1e9", "#fffaf8", "#4f3321", "#7a5f4e", "#4f3321", "#fbe3d6", "#f0dccf", "#ffffff"), topButtonText: "#000000" } },
  { id: "viola", label: "Viola olive", colors: { ...palette("#ecebe7", "#fafaf7", "#ffffff", "#22231f", "#62645c", "#526044", "#eff0e8", "#dedfd5"), iconText: "#3f4c33", accentSoft: "#e5e9dc", glow1: "#e0e4d4", glow2: "#d3d5ca", browserTheme: "#526044" } },
  { id: "white", label: "Clean white", colors: palette("#e4e4e2", "#ffffff", "#f4f4f2", "#161616", "#666666", "#161616", "#ececea", "#e4e4e2") },
  { id: "night", label: "Night", colors: palette("#050505", "#141414", "#232323", "#f6f1e4", "#a8a49a", "#f4e8be", "#2f2e2a", "#333333") },
  { id: "coffee", label: "Coffee", colors: palette("#1f1510", "#3b271c", "#4d3527", "#fbeee0", "#cdb39e", "#e9b887", "#5d4231", "#64483a") },
  { id: "rose", label: "Rose", colors: palette("#d9b8bb", "#fff0f1", "#ffffff", "#6b2737", "#96606b", "#a83f57", "#fbdde1", "#f3d3d8") },
  { id: "sky", label: "Sky", colors: palette("#a9bccb", "#eef6fc", "#ffffff", "#17364f", "#577389", "#1f6aa5", "#d9eaf7", "#d3e3ef") },
  { id: "forest", label: "Forest", colors: palette("#12211a", "#1d3529", "#294838", "#f0f5e9", "#aec2b2", "#c8dc9c", "#355a47", "#3b5f4d") },
  { id: "festive", label: "Festive red", colors: palette("#8e0b10", "#fdeeee", "#ffffff", "#8a070b", "#a94a4d", "#b00b10", "#fde8e8", "#f3cccc") },
];

export type PageStyle = { id: string; label: string; description: string; theme: Partial<ProfileTheme>; font: string; visibility: Partial<Profile["visibility"]> };
export const pageStyles: PageStyle[] = [
  {
    id: "modern", label: "Modern", description: "Photo, name and big round buttons with centred text.", font: "albert",
    theme: {
      cardStyle: "sheet", glow: false, deco: false, brandStyle: "viola", radius: 24, width: 580, shadow: 42,
      linkLayout: "center", linkAction: "menu", linkHeight: 64, linkGap: 14, linkRadius: 32, linkBorder: false,
      iconSize: 48, iconTile: false, avatarSize: 96, avatarRing: false, avatarShape: "circle",
    },
    visibility: { brand: true, brandTag: false, shareButton: true, avatar: true, title: true, kicker: false, linksHeading: false, linkCount: false, footer: false },
  },
  {
    id: "classic", label: "Classic card", description: "A floating card with icon tiles, headings and arrows.", font: "sans",
    theme: {
      cardStyle: "floating", glow: true, deco: true, brandStyle: "name", radius: 28, width: 480, shadow: 12,
      linkLayout: "classic", linkAction: "arrow", linkHeight: 70, linkGap: 10, linkRadius: 18, linkBorder: true,
      iconSize: 44, iconTile: true, avatarSize: 112, avatarRing: true, avatarShape: "circle",
    },
    visibility: { brand: true, brandTag: true, shareButton: true, avatar: true, title: true, kicker: true, linksHeading: true, linkCount: true, footer: true },
  },
  {
    id: "tiles", label: "Tiles", description: "Two links side by side, icon on top.", font: "albert",
    theme: {
      cardStyle: "sheet", glow: false, deco: false, brandStyle: "logo", radius: 24, width: 580, shadow: 42,
      linkLayout: "grid", linkAction: "none", linkHeight: 96, linkGap: 14, linkRadius: 24, linkBorder: false,
      iconSize: 52, iconTile: false, avatarSize: 96, avatarRing: false, avatarShape: "circle",
    },
    visibility: { brand: false, brandTag: false, shareButton: true, avatar: true, title: true, kicker: false, linksHeading: false, linkCount: false, footer: false },
  },
];
