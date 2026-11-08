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

export type ProfileTheme = {
  page: string; panel: string; button: string;
  text: string; muted: string; accent: string;
  line: string; iconBg: string; iconText: string; accentSoft: string;
  avatarBg: string; cardBorder: string; glow1: string; glow2: string;
  browserTheme: string;
  radius: number; width: number; linkRadius: number; shadow: number;
  deco: boolean;
  customFonts: CustomFont[];
  typography: Typography;
};

export type Profile = {
  language?: "en" | "ckb" | "ar";
  title: string; description: string; avatar: string;
  copy: {
    brandName: string; brandTag: string; kicker: string; sectionTitle: string;
    linkCountSuffix: string; footerText: string; footerBrand: string; emptyLinks: string;
  };
  visibility: {
    brand: boolean; brandTag: boolean; shareButton: boolean; avatar: boolean; title: boolean;
    kicker: boolean; bio: boolean; links: boolean; linksHeading: boolean; linkCount: boolean; emptyLinks: boolean;
    footer: boolean; footerRule: boolean; footerBrand: boolean;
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
    emptyLinks: "No links are published yet. Check back soon.",
  },
  visibility: {
    brand: true, brandTag: true, shareButton: true, avatar: true, title: true,
    kicker: true, bio: true, links: true, linksHeading: true, linkCount: true, emptyLinks: true,
    footer: true, footerRule: true, footerBrand: true,
  },
  theme: {
    page: "#e6dbce", panel: "#faf6f0", button: "#fffdf9",
    text: "#302820", muted: "#83796f", accent: "#8d5b3d",
    line: "#e9dfd4", iconBg: "#f2e9df", iconText: "#8d5b3d", accentSoft: "#f4ece3",
    avatarBg: "#f1e5d8", cardBorder: "#ffffff", glow1: "#f5ede3", glow2: "#d5c2af",
    browserTheme: "#8d5b3d",
    radius: 38, width: 537, linkRadius: 17, shadow: 42, deco: true,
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
  "cardBorder" | "glow1" | "glow2" | "browserTheme">;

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
