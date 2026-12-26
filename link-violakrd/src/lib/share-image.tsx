import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import LinkIcon from "@/components/link-icon";
import { contrast, mix, readable } from "@/lib/brand";
import type { Profile } from "@/lib/defaults";
import { isIconPreset } from "@/lib/media";
import { shareVersion } from "@/lib/share-version";
import { uploadRoot } from "@/lib/upload";

/**
 * The picture apps show when a page's link is shared, drawn from the page
 * itself: its colours, title font, photo and links. Every page keeps one of
 * three scenes, chosen by its address, so clients do not all look the same.
 *
 * Text is drawn by sharp (Pango), not next/og: that one cannot join Kurdish
 * and Arabic letters. Everything else is one SVG around those text pictures.
 */
const W = 1200, H = 630;

type Fonts = { family: string; files: string[] };
const FONTS: Record<string, Fonts> = {
  albert: { family: "Bio Albert", files: ["albert-sans-latin", "albert-sans-latin-ext"] },
  sans: { family: "Bio Sans", files: ["dm-sans-latin", "dm-sans-latin-ext"] },
  serif: { family: "Bio Serif", files: ["playfair-display-latin", "playfair-display-latin-ext"] },
};
const fontFile = (name: string) => path.join(/* turbopackIgnore: true */ process.cwd(), "src/lib/share-fonts", `${name}.ttf`);
const kurdish = "Viola Krd";

let fontsReady: Promise<void> | null = null;
/** A font file given to sharp once stays known by its name, for every later text. */
function loadFonts() {
  return fontsReady ??= (async () => {
    const files = [...Object.values(FONTS).flatMap(font => font.files.flatMap(file => [`${file}-regular`, `${file}-bold`])), "ViolaKrd-Regular", "ViolaKrd-Bold"];
    for (const file of files) await sharp({ text: { text: "a", fontfile: fontFile(file), rgba: true } }).png().toBuffer();
  })().catch(error => { fontsReady = null; throw error; });
}

const arabic = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/;
const firstLetter = /\p{L}/u;
const isRtl = (text: string) => arabic.test(text.match(firstLetter)?.[0] ?? "");
/** No emojis or control characters: the server has no font for them. */
const clean = (text: string) => text.replace(/[\p{Extended_Pictographic}\u200d\ufe0f\u{1f1e6}-\u{1f1ff}\p{Cc}]/gu, " ").replace(/\s+/g, " ").trim();
const xml = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

type Box = { href: string; width: number; height: number };
type TextOptions = { size: number; color: string; font: string; bold?: boolean; width?: number; center?: boolean; lineHeight?: number };
const dataUri = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;

/** Text as a picture, drawn at twice its size so turned text stays sharp. */
async function drawText(text: string, { size, color, font, bold, width, center, lineHeight = 1 }: TextOptions): Promise<Box> {
  const { data, info } = await sharp({
    text: {
      text: `<span foreground="${color}" weight="${bold ? "bold" : "normal"}" line_height="${lineHeight}">${xml(text)}</span>`,
      font: `${FONTS[font].family}, ${kurdish} ${size * 2}`, rgba: true, dpi: 72,
      ...(width ? { width: Math.round(width * 2), wrap: "word" as const } : {}), align: center ? "centre" : "left",
    },
  }).png().toBuffer({ resolveWithObject: true });
  return { href: dataUri(data), width: info.width / 2, height: info.height / 2 };
}

/** The largest size at which the text fits in the width and height. */
async function fitText(text: string, sizes: number[], maxHeight: (size: number) => number, options: Omit<TextOptions, "size"> & { width: number }) {
  let box!: Box;
  for (const size of sizes) {
    box = await drawText(text, { ...options, size });
    if (box.width <= options.width + 1 && box.height <= maxHeight(size)) return box;
  }
  return clipText(text, sizes.at(-1)!, maxHeight, options);
}

/** The start of a text, ending at a whole word unless that would lose too much. */
function shorten(text: string, length: number) {
  const part = text.slice(0, length), space = part.lastIndexOf(" ");
  const whole = length >= text.length || text[length] === " " || space < length * .6 ? part : part.slice(0, space);
  return `${whole.replace(/[\s,.،]+$/, "")}…`;
}

/** Shorter and shorter, until it fits. */
async function clipText(text: string, size: number, maxHeight: (size: number) => number, options: Omit<TextOptions, "size"> & { width: number }) {
  let low = 1, high = text.length, best = await drawText(text, { ...options, size });
  if (best.width <= options.width + 1 && best.height <= maxHeight(size)) return best;
  while (low <= high) {
    const length = (low + high) >> 1;
    const box = await drawText(shorten(text, length), { ...options, size });
    if (box.width <= options.width + 1 && box.height <= maxHeight(size)) { best = box; low = length + 1; } else high = length - 1;
  }
  return best;
}

/** Only files the app itself holds: pictures on other sites are never fetched. */
async function pictureFile(source: string): Promise<Buffer | null> {
  try {
    const upload = source.match(/^\/uploads\/media\/([A-Za-z0-9._-]+)$/)?.[1];
    if (upload && !/^\.+$/.test(upload)) return await readFile(path.join(/* turbopackIgnore: true */ uploadRoot(), "media", upload));
    const shipped = source.match(/^\/([a-z0-9-]+\.(?:svg|png|jpg))$/i)?.[1];
    if (shipped) return await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "public", shipped));
    const inline = source.match(/^data:image\/[a-z+]+;base64,([A-Za-z0-9+/=\s]+)$/i)?.[1];
    return inline ? Buffer.from(inline, "base64") : null;
  } catch { return null; }
}

async function picture(source: string, size: number, cover: boolean): Promise<string | null> {
  const file = await pictureFile(source);
  if (!file) return null;
  try {
    let image = sharp(file, { limitInputPixels: 60_000_000, density: 200 }).rotate();
    // Logos often have a wide empty edge, which would make them tiny.
    if (!cover) image = sharp(await image.png().toBuffer()).trim({ threshold: 8 });
    return dataUri(await image.resize(size * 2, size * 2, { fit: cover ? "cover" : "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer());
  } catch { return null; }
}

/** The colour behind the logo: the page's own, unless the logo would vanish on it. */
async function logoBack(logo: string, own: string, others: string[]) {
  const { data } = await sharp(Buffer.from(logo.split(",")[1], "base64")).resize(48, 48).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const seen: string[] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) seen.push(`#${data.subarray(i, i + 3).toString("hex")}`);
  if (!seen.length) return own;
  // How much of the logo stands out on a colour.
  const clear = (color: string) => seen.filter(pixel => contrast(pixel, color) >= 1.9).length / seen.length;
  if (clear(own) >= .6) return own;
  return [own, ...others].reduce((best, color) => clear(color) > clear(best) + .1 ? color : best);
}

const image = (box: Box, x: number, y: number) => `<image href="${box.href}" x="${x}" y="${y}" width="${box.width}" height="${box.height}"/>`;

type Icon = (cx: number, cy: number, size: number, color: string) => string;
async function linkIcon(name: string): Promise<Icon> {
  if (isIconPreset(name)) {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const inner = renderToStaticMarkup(<LinkIcon name={name} />);
    return (cx, cy, size, color) => inner.replace(/^<svg width="30" height="30"/, `<svg xmlns="http://www.w3.org/2000/svg" x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" color="${color}"`);
  }
  const own = await picture(name, 64, false);
  if (own) return (cx, cy, size) => `<image href="${own}" x="${cx - size * .6}" y="${cy - size * .6}" width="${size * 1.2}" height="${size * 1.2}"/>`;
  return linkIcon("link");
}

type Scene = {
  p: Profile; title: string; font: string; cx: number; turn: number;
  back: string; ink: string; glow: string;
  logo: (cx: number, cy: number, r: number, shape: "circle" | "tile") => string;
  links: { title: string; icon: Icon }[]; icons: Icon[];
};

/** The client's real page, on a phone. */
async function phone({ p, title, font, links, icons, logo }: Scene, x: number, y: number) {
  const t = p.theme, width = 344, inner = 276, left = x + (width - inner) / 2, middle = x + width / 2;
  const name = await clipText(title, 29, size => size * 1.5, { font, bold: true, color: t.text, width: inner });
  const top = y + 262, parts: string[] = [];
  const rows = links.slice(0, t.linkLayout === "grid" ? 6 : 5);
  const grid = t.linkLayout === "grid", height = grid ? 104 : 60, gap = 13;
  const radius = Math.min(t.linkRadius, height / 2);
  for (let i = 0; i < Math.max(rows.length, 4); i++) {
    const link = rows[i], w = grid ? (inner - gap) / 2 : inner;
    const bx = left + (grid && i % 2 ? w + gap : 0), by = top + (grid ? Math.floor(i / 2) : i) * (height + gap);
    parts.push(`<rect x="${bx}" y="${by}" width="${w}" height="${height}" rx="${radius}" fill="${t.button}" ${t.linkBorder ? `stroke="${t.line}" stroke-width="1.5"` : ""} opacity="${link ? 1 : .5}"/>`);
    if (!link) continue;
    const plain = t.linkLayout === "text", classic = t.linkLayout === "classic";
    const label = await clipText(link.title, 17, size => size * 1.6, { font, color: t.text, width: grid ? w - 20 : plain ? w - 40 : w - 100, bold: true });
    if (grid) {
      parts.push(link.icon(bx + w / 2, by + 38, 30, t.iconText), image(label, bx + (w - label.width) / 2, by + 76 - label.height / 2));
    } else {
      if (classic) parts.push(`<rect x="${bx + 11}" y="${by + 11}" width="38" height="38" rx="11" fill="${t.iconBg}"/>`);
      if (!plain) parts.push(link.icon(bx + 30, by + height / 2, 22, t.iconText));
      parts.push(image(label, classic ? bx + 62 : bx + (w - label.width) / 2, by + (height - label.height) / 2));
    }
  }
  return `<g>
    <rect x="${x - 6}" y="${y + 14}" width="${width + 12}" height="720" rx="60" fill="#000" opacity=".42" filter="url(#shadow)"/>
    <rect x="${x - 11}" y="${y - 11}" width="${width + 22}" height="742" rx="63" fill="#101011"/>
    <rect x="${x - 11}" y="${y - 11}" width="${width + 22}" height="742" rx="63" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/>
    <rect x="${x}" y="${y}" width="${width}" height="720" rx="52" fill="${t.panel}"/>
    <rect x="${middle - 46}" y="${y + 14}" width="92" height="25" rx="12.5" fill="#101011"/>
    ${logo(middle, y + 128, 58, t.avatarShape === "circle" ? "circle" : "tile")}
    ${image(name, middle - name.width / 2, y + 222 - name.height / 2)}
    ${parts.join("")}
  </g>`;
}

const ring = (cx: number, cy: number, r: number, color: string, opacity: number, width = 1.5, dash = "") =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${width}" ${dash && `stroke-dasharray="${dash}"`}/>`;

/** Phone in front of wide rings. */
async function rings(s: Scene) {
  return [200, 290, 380, 470, 560].map((r, i) => ring(s.cx, 330, r, s.ink, .2 - i * .032)).join("")
    + `<g transform="rotate(${6 * s.turn} ${s.cx} 400)">${await phone(s, s.cx - 172, 74)}</g>`;
}

/** Turned phone on a bright shape, with the logo as a floating tile. */
async function tile(s: Scene) {
  const x = s.cx - 205 * s.turn, y = 440;
  return `<g transform="rotate(${-9 * s.turn} ${s.cx} 330)"><rect x="${s.cx - 215}" y="-190" width="430" height="1040" rx="215" fill="${s.glow}" opacity=".3"/></g>
    <g transform="rotate(${-8 * s.turn} ${s.cx} 400)">${await phone(s, s.cx - 142 - (s.turn < 0 ? 60 : 0), 70)}</g>
    <g transform="rotate(${-8 * s.turn} ${x} ${y})"><rect x="${x - 78}" y="${y - 66}" width="156" height="156" rx="40" fill="#000" opacity=".4" filter="url(#shadow)"/>${s.logo(x, y, 78, "tile")}</g>`;
}

/** The logo, with the page's links circling it. */
async function orbit(s: Scene) {
  const cy = 315, r = 208, icons = s.icons.slice(0, 6), t = s.p.theme;
  const bubbles = icons.map((icon, i) => {
    const angle = (-58 + i * 360 / icons.length) * Math.PI / 180, x = s.cx + Math.cos(angle) * r, y = cy + Math.sin(angle) * r;
    return `<circle cx="${x}" cy="${y + 8}" r="40" fill="#000" opacity=".3" filter="url(#soft)"/><circle cx="${x}" cy="${y}" r="40" fill="${t.button}"/>${icon(x, y, 36, t.iconText)}`;
  });
  return `<circle cx="${s.cx}" cy="${cy}" r="278" fill="${s.glow}" opacity=".16"/>${ring(s.cx, cy, r, s.ink, .4, 2, "2 11")}${ring(s.cx, cy, 278, s.ink, .16)}${ring(s.cx, cy, 365, s.ink, .1)}
    <circle cx="${s.cx}" cy="${cy + 18}" r="132" fill="#000" opacity=".4" filter="url(#shadow)"/>${s.logo(s.cx, cy, 134, "circle")}${bubbles.join("")}`;
}

const scenes = [rings, tile, orbit];
const sceneOf = (slug: string) => createHash("sha1").update(slug).digest()[5] % scenes.length;

async function draw(p: Profile, slug: string): Promise<Buffer> {
  await loadFonts();
  const scene = sceneOf(slug);
  const t = p.theme, titleStyle = t.typography.title;
  const font = FONTS[titleStyle.font] ? titleStyle.font : "sans";
  const plain = clean(p.title) || clean(p.seo.title) || "Links";
  const title = titleStyle.uppercase ? plain.toUpperCase() : plain;
  const description = clean(p.description || p.seo.description);
  const rtl = isRtl(title);

  // A light page gets a deep background in its own colour, a dark page stays dark.
  const light = contrast(t.panel, "#000000") > 8;
  const back = light ? readable(contrast(t.accent, "#ffffff") > contrast(t.text, "#ffffff") * .35 ? t.accent : t.text, "#ffffff", 6) : t.page;
  const ink = readable(light ? mix(t.panel, "#ffffff", .4) : t.text, back, 6);
  const glow = light ? mix(back, "#ffffff", .42) : t.accent;

  const photo = await picture(p.avatar, 304, t.avatarFit === "cover");
  const letter = photo ? null : await drawText([...title][0], { size: 120, font, bold: true, color: readable(t.iconText, t.avatarBg, 3) });
  const logoColor = photo && t.avatarFit !== "cover" ? await logoBack(photo, t.avatarBg, [t.accent, t.text, back, "#ffffff", "#141414"]) : t.avatarBg;
  let clip = 0;
  const logo: Scene["logo"] = (cx, cy, r, shape) => {
    const id = `logo${clip++}`, round = shape === "circle" ? r : r * .5;
    const frame = `x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" rx="${round}"`;
    const size = t.avatarFit === "cover" ? r : r * (shape === "circle" ? .64 : .74);
    const mark = photo ? `<image href="${photo}" x="${cx - size}" y="${cy - size}" width="${size * 2}" height="${size * 2}"/>`
      : letter ? image({ ...letter, width: letter.width * r / 120, height: letter.height * r / 120 }, cx - letter.width * r / 240, cy - letter.height * r / 240) : "";
    return `<clipPath id="${id}"><rect ${frame}/></clipPath><rect ${frame} fill="${logoColor}"/><g clip-path="url(#${id})">${mark}</g>`;
  };

  const all = p.visibility.links ? p.links.filter(link => link.url && link.enabled !== false) : [];
  const drawn = await Promise.all(all.slice(0, 12).map(async link => ({ title: clean(link.title) || "Link", icon: await linkIcon(link.icon), place: link.place, name: link.icon })));
  // The same icon twice says nothing new.
  const icons = drawn.filter((link, i) => drawn.findIndex(other => other.name === link.name) === i).map(link => link.icon);
  const s: Scene = { p, title, font, cx: rtl ? 258 : 942, turn: rtl ? -1 : 1, back, ink, glow, logo, icons, links: drawn.filter(link => link.place !== "icon") };
  const art = await scenes[scene](s);

  const column = 560, name = await fitText(title, [104, 94, 84, 74, 66, 58, 50], size => size * (title.length > 12 ? 2.55 : 1.4), { font, bold: true, color: ink, width: column, lineHeight: rtl ? .9 : font === "serif" ? .8 : .86 });
  const about = description ? await clipText(description, 31, size => size * 2.9, { font: font === "serif" ? "sans" : font, color: mix(ink, back, .2), width: 510 }) : null;
  // The orbit already shows the icons around the logo.
  const row = scene === 2 ? [] : icons.slice(0, 6), dot = 32;
  // Uploaded icons keep their own colours, made for the page's buttons: show them on that colour.
  const uploaded = drawn.some(link => !isIconPreset(link.name));
  const height = name.height + (about ? 36 + about.height : 0) + (row.length ? 44 + dot * 2 : 0);
  let y = (H - height) / 2;
  const at = (width: number) => rtl ? W - 76 - width : 76;
  const words = [image(name, at(name.width), y)];
  y += name.height + 36;
  if (about) { words.push(image(about, at(about.width), y)); y += about.height; } else y -= 36;
  row.forEach((icon, i) => {
    const cx = (rtl ? W - 76 - dot : 76 + dot) + i * (dot * 2 + 14) * (rtl ? -1 : 1), cy = y + 44 + dot;
    words.push(`<circle cx="${cx}" cy="${cy}" r="${dot}" ${uploaded ? `fill="${t.button}"` : `fill="${ink}" fill-opacity=".14" stroke="${ink}" stroke-opacity=".3" stroke-width="1.5"`}/>${icon(cx, cy, 29, uploaded ? t.iconText : ink)}`);
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="back" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(back, "#ffffff", .05)}"/><stop offset="1" stop-color="${mix(back, "#000000", .38)}"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="${glow}" stop-opacity=".62"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
      <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="26"/></filter>
      <filter id="soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#back)"/>
    <circle cx="${s.cx}" cy="250" r="470" fill="url(#glow)"/>
    <circle cx="${rtl ? W : 0}" cy="${H}" r="420" fill="url(#glow)" opacity=".4"/>
    ${art}${words.join("")}
  </svg>`;
  // JPEG: WhatsApp drops pictures over a few hundred KB.
  return sharp(Buffer.from(svg), { unlimited: true }).flatten({ background: back }).jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
}

const drawn = new Map<string, { version: string; jpeg: Promise<Buffer> }>();
export async function shareImage(p: Profile, slug: string): Promise<Buffer> {
  const version = shareVersion(p), kept = drawn.get(slug);
  if (kept?.version === version) return kept.jpeg;
  const jpeg = draw(p, slug);
  drawn.delete(slug);
  drawn.set(slug, { version, jpeg });
  if (drawn.size > 60) drawn.delete(drawn.keys().next().value!);
  jpeg.catch(() => { if (drawn.get(slug)?.jpeg === jpeg) drawn.delete(slug); });
  return jpeg;
}

export async function shareResponse(p: Profile, slug: string): Promise<Response> {
  const jpeg = await shareImage(p, slug);
  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg", "Content-Length": String(jpeg.length), "Cache-Control": "public, max-age=300" },
  });
}
