/**
 * Pure, environment-free helpers shared by server components and the client
 * admin editor. Nothing in here may touch `server-only` APIs.
 *
 * Both functions are security boundaries: their return values end up inside
 * `href` and `src` attributes, so anything that is not a plain path, a normal
 * web URL, or a base64 image is discarded rather than escaped.
 */

/** Glyphs offered in the admin icon picker. Anything else is a custom image. */
export const iconPresets = [
  "location", "instagram", "tiktok", "facebook", "whatsapp", "telegram",
  "x", "youtube", "spotify", "github", "linkedin", "discord",
  "snapchat", "threads", "pinterest", "reddit", "apple", "google",
  "website", "mail", "phone", "link", "star", "heart",
  "cart", "calendar", "music", "video", "download", "chat",
  "menu", "coffee", "food", "sticker", "gift", "camera", "image", "clock",
  "ticket", "delivery", "store", "book", "briefcase", "messenger", "folder", "home",
] as const;

export type IconPreset = (typeof iconPresets)[number];

const base64ImagePattern = /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|svg\+xml);base64,[A-Za-z0-9+/=\s]+$/i;
const safeProtocols = new Set(["http:", "https:", "mailto:", "tel:"]);

/**
 * Accepts site-relative paths, http(s) URLs and base64 image data URLs.
 * Rejects `javascript:`, `data:text/html`, protocol-relative `//host`, etc.
 */
export function safeImageSource(value: unknown, max = 2048): string {
  const raw = typeof value === "string" ? value.trim().slice(0, max) : "";
  if (!raw) return "";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  if (base64ImagePattern.test(raw)) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

/**
 * Link destinations are rendered as `href` values, so a `javascript:` URL here
 * would be a stored XSS against every visitor of the published profile.
 */
export function safeLinkUrl(value: unknown): string {
  const raw = typeof value === "string" ? value.trim().slice(0, 2048) : "";
  if (!raw) return "";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const url = new URL(raw);
    return safeProtocols.has(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

/** True when the value looks like an icon preset rather than an image path. */
export function isIconPreset(value: string): value is IconPreset {
  return (iconPresets as readonly string[]).includes(value);
}

/**
 * Whether an image is a raster format that every renderer can handle:
 * browsers, WhatsApp/Telegram/Facebook share cards, and the Satori-based
 * generator behind /icon, /apple-icon and /opengraph-image.
 *
 * SVG and WebP are deliberately excluded. Social apps drop SVG silently, and
 * Satori cannot rasterise it, so both end up as a blank box rather than an
 * error. Everything unrecognised therefore falls back to a generated image,
 * which is always correct.
 */
export function isRasterImage(value: string): boolean {
  const source = safeImageSource(value);
  return Boolean(source) && /\.(png|jpe?g|jfif)(\?|#|$)/i.test(source!);
}

/**
 * Social platforms refuse SVG share images, so the admin editor surfaces a
 * warning rather than silently producing a preview with no picture.
 */
export function shareImageWarning(value: string): string | null {
  if (!safeImageSource(value)) return null;
  if (!isRasterImage(value)) {
    return "Most social apps only read PNG and JPG for share images. The picture made from this page is used instead.";
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * Link kinds
 *
 * The admin picks *what* a row is (a phone number, a WhatsApp chat, an
 * email address) and types only the natural value for it. The final URL is
 * derived by buildLinkUrl so the published href is always well-formed, and
 * the same function runs on the client (live preview) and on the server
 * (normalisation), so the two can never disagree.
 * ------------------------------------------------------------------ */

/**
 * Placeholders must never contain real details. They sit inside an empty input
 * and are easy to mistake for the saved value, so a real address or handle
 * here reads as hardcoded content that the owner cannot edit away.
 */
export const linkKinds = [
  { id: "link", label: "Website or link", placeholder: "https://example.com", icon: "website", valueLabel: "Link or URL", hint: "Any web address, including deep links." },
  { id: "phone", label: "Phone number", placeholder: "0750 123 4567", icon: "phone", valueLabel: "Phone number", hint: "Tapping the card starts a phone call. Include the country code if visitors call from abroad." },
  { id: "whatsapp", label: "WhatsApp", placeholder: "0750 123 4567", icon: "whatsapp", valueLabel: "WhatsApp number", hint: "Opens a chat with this number. A number starting with 07 is taken as Iraqi; for other countries include the country code." },
  { id: "email", label: "Email address", placeholder: "hello@example.com", icon: "mail", valueLabel: "Email address", hint: "Opens the visitor's mail app." },
  { id: "sms", label: "Text message (SMS)", placeholder: "0750 123 4567", icon: "chat", valueLabel: "Mobile number", hint: "Opens a new text message." },
  { id: "telegram", label: "Telegram", placeholder: "yourhandle", icon: "telegram", valueLabel: "Telegram username", hint: "With or without the leading @." },
  { id: "maps", label: "Map location", placeholder: "Business name, street, city", icon: "location", valueLabel: "Address or place", hint: "Paste a Google Maps link, or write the place and we search for it." },
] as const;

export type LinkKind = (typeof linkKinds)[number]["id"];

export const linkKindMeta = (kind: string) => linkKinds.find(k => k.id === kind) ?? linkKinds[0];

export const isLinkKind = (value: unknown): value is LinkKind =>
  linkKinds.some(k => k.id === value);

/** Is this address a call or a WhatsApp chat, however it was typed in? */
export function contactKind(url: string): "phone" | "whatsapp" | null {
  if (/^tel:/i.test(url)) return "phone";
  return /^(https?:\/\/((www\.|api\.)?whatsapp\.com\/send|wa\.me\/)|whatsapp:)/i.test(url) ? "whatsapp" : null;
}

const isNumberKind = (kind: string) => ["phone", "sms", "whatsapp"].includes(kind);
/** Arabic and Kurdish digits as 0-9, so a number can be typed on any keyboard. */
export const latinDigits = (value: string) => value.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));

/** Strips everything except digits and a single leading plus. */
function phoneDigits(value: string) {
  const trimmed = value.trim().replace(/[^\d+]/g, "");
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + digitsOnly(trimmed);
}

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const telegramPattern = /^[A-Za-z0-9_]{4,32}$/;

/**
 * Derives the href for a link row. Returns "" when the value cannot produce a
 * usable destination — the public page then hides the row rather than
 * rendering a dead card.
 */
export function buildLinkUrl(kind: string, value: string): string {
  const raw = typeof value === "string" ? (isNumberKind(kind) ? latinDigits(value) : value).trim() : "";
  if (!raw) return "";

  switch (kind) {
    case "phone": {
      const digits = digitsOnly(raw);
      return digits.length >= 4 ? `tel:${phoneDigits(raw)}` : "";
    }
    case "sms": {
      const digits = digitsOnly(raw);
      return digits.length >= 4 ? `sms:${phoneDigits(raw)}` : "";
    }
    case "whatsapp": {
      // wa.me requires a full international number with no + or separators.
      // An Iraqi mobile written the local way (0750…, 750…, +964 0750…) gets 964 in front.
      const digits = digitsOnly(raw).replace(/^00/, "").replace(/^(?:964)?0?(7[3-9]\d{8})$/, "964$1");
      return digits.length >= 8 ? `https://wa.me/${digits}` : "";
    }
    case "email": {
      const candidate = raw.replace(/^mailto:/i, "");
      return emailPattern.test(candidate) ? `mailto:${candidate}` : "";
    }
    case "telegram": {
      const handle = raw.replace(/^(https?:\/\/)?(t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/\/+$/, "");
      return telegramPattern.test(handle) ? `https://t.me/${handle}` : "";
    }
    case "maps":
      // A pasted maps link already points at the exact place: searching for its text finds nothing.
      if (/^https?:\/\//i.test(raw)) return safeLinkUrl(raw);
      return raw.length >= 2 ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(raw)}` : "";
    default:
      // "instagram.com/name" is what people type; it only lacks the scheme.
      return safeLinkUrl(/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(raw) ? `https://${raw}` : raw);
  }
}

/** Human-readable summary of where a link goes, shown under the field. */
export function describeLink(kind: string, value: string, url: string): string {
  if (!url) return "";
  switch (kind) {
    case "phone": return `Taps open the dialler with ${url.slice("tel:".length)}`;
    case "whatsapp": return `Taps open a WhatsApp chat with +${url.split("/").pop()}`;
    case "sms": return `Taps open a new text message to ${url.slice("sms:".length)}`;
    case "email": return `Taps open a mail draft to ${url.slice("mailto:".length)}`;
    case "telegram": return `Taps open a Telegram chat with @${url.split("/").pop()}`;
    case "maps": return /^https?:/i.test(value.trim()) ? `Taps open this map: ${url}` : `Taps open Google Maps searching “${value.trim()}”`;
    default: return url;
  }
}

const iconHosts: [RegExp, IconPreset, string][] = [
  [/(^|\.)instagram\.com$/, "instagram", "Instagram"], [/(^|\.)tiktok\.com$/, "tiktok", "TikTok"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook", "Facebook"], [/(^|\.)(wa\.me|whatsapp\.com)$/, "whatsapp", "WhatsApp"],
  [/(^|\.)(t\.me|telegram\.me)$/, "telegram", "Telegram"], [/(^|\.)(x\.com|twitter\.com)$/, "x", "X"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube", "YouTube"], [/(^|\.)spotify\.com$/, "spotify", "Spotify"],
  [/(^|\.)linkedin\.com$/, "linkedin", "LinkedIn"], [/(^|\.)snapchat\.com$/, "snapchat", "Snapchat"],
  [/(^|\.)threads\.(net|com)$/, "threads", "Threads"], [/(^|\.)pinterest\.com$/, "pinterest", "Pinterest"],
  [/(^|\.)(m\.me|messenger\.com)$/, "messenger", "Messenger"], [/^(maps\.app\.goo\.gl|maps\.google\.[a-z.]+)$/, "location", "Location"],
  [/^drive\.google\.com$/, "folder", "Google Drive"],
];

/** The icon and name that fit a web address, so a pasted link needs no more work. */
export function guessFromUrl(url: string): { icon: IconPreset; title: string } | null {
  try {
    const host = new URL(url).hostname.toLowerCase();
    const found = iconHosts.find(([pattern]) => pattern.test(host));
    return found ? { icon: found[1], title: found[2] } : null;
  } catch { return null; }
}
