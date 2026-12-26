import type { ColorKey, ProfileTheme } from "./defaults";

/**
 * Page colours made from a client's saved brand colours. Text is pushed darker
 * or lighter until it can be read, so any pair of colours gives a usable page.
 */
export type BrandColors = { main: string; accent: string | null };
type Rgb = [number, number, number];
export type Palette = Pick<ProfileTheme, ColorKey>;

const isHex = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const rgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const hex = (color: Rgb) => `#${color.map(part => Math.round(part).toString(16).padStart(2, "0")).join("")}`;
/** `amount` of `b` in `a`: 0 is all `a`, 1 is all `b`. */
export const mix = (a: string, b: string, amount: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((part, i) => part + (y[i] - part) * amount) as Rgb); };
const luminance = (color: string) => {
  const [r, g, b] = rgb(color).map(part => { const v = part / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
};
export const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** The same colour, moved toward black or white until it reads on `on`. */
export function readable(color: string, on: string, wanted: number) {
  const toward = luminance(on) > .35 ? "#000000" : "#ffffff";
  for (let step = 0; step <= 20; step++) { const next = mix(color, toward, step / 20); if (contrast(next, on) >= wanted) return next; }
  return toward;
}

/** What the Calendar fills in when nobody chose: not this client's colours. */
const untouched = { main: "#0F3F35", accent: "#FFD22E" };
export function brandColors(main: unknown, accent: unknown): BrandColors | null {
  if (!isHex(main)) return null;
  const second = isHex(accent) && accent.toUpperCase() !== untouched.accent ? accent.toLowerCase() : null;
  if (main.toUpperCase() === untouched.main && !second) return null;
  return { main: main.toLowerCase(), accent: second };
}

function build(page: string, panel: string, button: string, text: string, accent: string): Palette {
  const soft = mix(panel, accent, .12);
  return {
    page, panel, button, text, accent, muted: readable(mix(text, panel, .32), panel, 4.5), line: mix(panel, text, .14),
    iconText: readable(accent, soft, 3), iconBg: soft, accentSoft: soft, avatarBg: soft, cardBorder: panel,
    glow1: panel, glow2: soft, browserTheme: panel, topButton: button, topButtonText: text,
  };
}

export function brandThemes({ main, accent }: BrandColors): { id: string; label: string; colors: Palette }[] {
  const second = accent && accent !== main ? accent : null;
  // Black or white alone has no hue to tint a page with.
  const pale = second && luminance(second) > .6 ? second : null;
  const deep = luminance(main) < .75 ? main : second && luminance(second) < .75 ? second : "#1b1b1b";
  const panel = pale ? mix(pale, "#ffffff", .35) : mix(deep, "#ffffff", .93);
  const button = mix(panel, "#ffffff", .75);
  const text = readable(deep, panel, 7);
  const light = build(mix(deep, "#ffffff", .62), panel, button, text, readable(deep, panel, 3));

  const card = luminance(deep) < .12 ? deep : mix(deep, "#000000", .55);
  const darkText = readable(pale ?? "#ffffff", card, 7);
  const highlight = readable(second && luminance(second) > .15 ? second : darkText, card, 4.5);
  const dark = build(mix(card, "#000000", .45), card, mix(card, "#ffffff", .12), darkText, highlight);
  return [{ id: "brand-light", label: "Brand light", colors: light }, { id: "brand-dark", label: "Brand dark", colors: dark }];
}
