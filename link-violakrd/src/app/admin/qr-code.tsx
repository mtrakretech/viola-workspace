"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import qrcode from "qrcode-generator";
import { bioMedia } from "@/lib/base-path";
import { contrast } from "@/lib/brand";
import { Swatches } from "./client-logo";
import { ink, readPicture, type Logo } from "./logo-art";

const quiet = 4; // Empty squares around the code: scanners need them.

type Shape = "soft" | "dots" | "square";
const shapes: [Shape, string][] = [["soft", "Soft"], ["dots", "Dots"], ["square", "Classic"]];

/** The code in squares of 1, without the empty edge. High error correction keeps it readable under the logo. */
function qrParts(address: string, colour: string, shape: Shape, logo: Logo | null) {
  const code = qrcode(0, "H");
  code.addData(address);
  code.make();
  const count = code.getModuleCount();
  // An odd number of squares keeps the logo's white plate centred on the grid.
  let hole = logo ? Math.floor(count * .25) : 0;
  if (hole && hole % 2 === 0) hole--;
  const from = (count - hole) / 2, to = from + hole;
  const eye = (x: number, y: number) => (y < 7 && (x < 7 || x >= count - 7)) || (y >= count - 7 && x < 7);
  // The small square near the last corner helps scanners with the grid: drawn whole, like the big ones.
  const mark = count > 21 && count < 45 ? count - 9 : 0;
  const inMark = (x: number, y: number) => mark > 0 && x >= mark && x < mark + 5 && y >= mark && y < mark + 5;
  const dark = (x: number, y: number) => x >= 0 && y >= 0 && x < count && y < count && code.isDark(y, x) && !eye(x, y) && !inMark(x, y) && !(hole && x >= from && x < to && y >= from && y < to);
  let path = "";
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
    if (!dark(x, y)) continue;
    if (shape === "square") { path += `M${x} ${y}h1v1h-1z`; continue; }
    if (shape === "dots") { path += `M${x + .01} ${y + .5}a.49 .49 0 1 0 .98 0a.49 .49 0 1 0 -.98 0z`; continue; }
    // Soft: a corner is round only where both of its sides are free, so neighbours flow together.
    const up = dark(x, y - 1), down = dark(x, y + 1), left = dark(x - 1, y), right = dark(x + 1, y);
    const corner = (free: boolean, dx: number, dy: number, sx: number, sy: number) => free ? `a.5 .5 0 0 1 ${dx} ${dy}` : `l${sx} ${sy}l${dx - sx} ${dy - sy}`;
    path += `M${x} ${y + .5}${corner(!up && !left, .5, -.5, 0, -.5)}${corner(!up && !right, .5, .5, .5, 0)}${corner(!down && !right, -.5, .5, 0, .5)}${corner(!down && !left, -.5, -.5, -.5, 0)}z`;
  }
  const [outer, middle, inner] = shape === "square" ? [0, 0, 0] : shape === "dots" ? [2.6, 1.8, 1.3] : [2.2, 1.35, .95];
  const small = mark ? `<rect x="${mark + .5}" y="${mark + .5}" width="4" height="4" rx="${outer / 3}" fill="none" stroke="${colour}"/><rect x="${mark + 2}" y="${mark + 2}" width="1" height="1" rx="${inner / 4}" fill="${colour}"/>` : "";
  const eyes = [[0, 0], [count - 7, 0], [0, count - 7]].map(([x, y]) => `<rect x="${x}" y="${y}" width="7" height="7" rx="${outer}" fill="${colour}"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" rx="${middle}" fill="#ffffff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="${inner}" fill="${colour}"/>`).join("");
  let picture = "";
  if (logo) {
    const canvas = document.createElement("canvas");
    canvas.width = logo.image.width; canvas.height = logo.image.height;
    const context = canvas.getContext("2d")!;
    // A photo gets soft corners, like the code around it.
    if (logo.solid && shape !== "square") { context.roundRect(0, 0, canvas.width, canvas.height, Math.min(canvas.width, canvas.height) * .2); context.clip(); }
    context.drawImage(logo.image, 0, 0);
    // A pale logo would vanish on the white plate: give it the code's colour.
    if (!logo.solid && logo.light > .72) { context.globalCompositeOperation = "source-in"; context.fillStyle = colour; context.fillRect(0, 0, canvas.width, canvas.height); }
    picture = image(canvas, from + .5, from + .5, hole - 1, hole - 1);
  }
  return { count, drawing: `<path d="${path}" fill="${colour}"/>${eyes}${small}${picture}` };
}

/** Older print programs only know the xlink form. */
function image(canvas: HTMLCanvasElement, x: number, y: number, width: number, height: number) {
  const data = canvas.toDataURL("image/png");
  return `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${data}" xlink:href="${data}"/>`;
}

/** Words as a picture: a saved file has no fonts of its own, and Kurdish needs the right one. */
function words(text: string, size: number, weight: number, colour: string, center: number, top: number, room: number) {
  const canvas = document.createElement("canvas"), context = canvas.getContext("2d")!;
  const font = (px: number) => `${weight} ${px}px ${getComputedStyle(document.body).fontFamily}`;
  context.font = font(size);
  const fit = Math.min(size, size * room / Math.max(1, context.measureText(text).width));
  context.font = font(fit);
  const width = Math.ceil(context.measureText(text).width) + 8, height = Math.ceil(fit * 1.6);
  canvas.width = width * 2; canvas.height = height * 2;
  context.scale(2, 2); context.font = font(fit); context.fillStyle = colour; context.textAlign = "center"; context.textBaseline = "middle";
  context.fillText(text, width / 2, height / 2);
  return image(canvas, center - width / 2, top + (size * 1.6 - height) / 2, width, height);
}

type Card = { colour: string; text: string; title: string; address: string };
const cardWidth = 1200, cardHeight = 1500;

/** The code alone, or on a card with the page's name, ready to print. */
function qrSvg(address: string, colour: string, shape: Shape, logo: Logo | null, card: Card | null) {
  const { count, drawing } = qrParts(address, colour, shape, logo);
  const open = (width: number, height: number, w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${width} ${height}" width="${w}" height="${h}">`;
  if (!card) { const size = count + quiet * 2; return `${open(size, size, 1600, 1600)}<rect width="${size}" height="${size}" fill="#ffffff"/><g transform="translate(${quiet} ${quiet})">${drawing}</g></svg>`; }
  const plate = 960, scale = plate / (count + quiet * 2);
  return `${open(cardWidth, cardHeight, cardWidth, cardHeight)}<rect width="${cardWidth}" height="${cardHeight}" fill="${card.colour}"/><rect x="120" y="120" width="${plate}" height="${plate}" rx="72" fill="#ffffff"/><g transform="translate(${120 + quiet * scale} ${120 + quiet * scale}) scale(${scale})">${drawing}</g>${words(card.title, 88, 700, card.text, 600, 1150, 960)}${words(card.address, 42, 500, card.text, 600, 1300, 960)}</svg>`;
}

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export default function QrDialog({ title, slug, address, avatar, text, card = "#ffffff", onClose }: { title: string; slug: string; address: string; avatar: string; /** The page's text colour, offered when dark enough to scan. */ text?: string; /** The page's own colour, for the printed card. */ card?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [logo, setLogo] = useState<Logo | null>(null);
  const [withLogo, setWithLogo] = useState(true);
  const [colour, setColour] = useState(ink);
  const [shape, setShape] = useState<Shape>("soft");
  const [onCard, setOnCard] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    dialog.current?.showModal();
    // Without a photo, or when it cannot be read, the code simply has no logo.
    if (avatar) readPicture(bioMedia(avatar)).then(setLogo).catch(() => {});
  }, [avatar]);

  const shown = address.replace(/^https?:\/\//, "");
  const cardText = text && contrast(text, card) >= 4.5 ? text : contrast("#ffffff", card) > contrast(ink, card) ? "#ffffff" : ink;
  const svg = useMemo(() => qrSvg(address, colour, shape, withLogo ? logo : null, onCard ? { colour: card, text: cardText, title, address: shown } : null), [address, colour, shape, withLogo, logo, onCard, card, cardText, title, shown]);
  const source = useMemo(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, [svg]);
  const name = `${slug === "default" ? "bio-link" : slug}-qr`;

  const savePng = async () => {
    setError("");
    try {
      const image = new Image(); image.src = source; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = onCard ? cardWidth * 2 : 1600; canvas.height = onCard ? cardHeight * 2 : 1600;
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/png"));
      if (!blob) throw new Error();
      download(blob, `${name}.png`);
    } catch { setError("Could not make the picture. Try the SVG file."); }
  };

  const colours = [[ink, "Black"], ...(text && contrast(text, "#ffffff") >= 5 && contrast(text, ink) > 1.3 ? [[text, "Page colour"]] : [])];
  return <dialog ref={dialog} className="client-logo-dialog qr-dialog" aria-label={`QR code for ${title}`} onClose={onClose} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
    <div className="client-logo-body">
      <header><strong>QR code · {title}</strong><button type="button" className="client-logo-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button></header>
      <div className="qr-layout">
        <div className={`qr-preview${onCard ? " is-card" : ""}`}><img src={source} alt={`QR code that opens ${address}`} /></div>
        <div className="qr-options">
          <p className="qr-address"><small>Opens</small>{shown}</p>
          <Pick label="Print as" options={[["card", "Card with name"], ["code", "Code only"]]} value={onCard ? "card" : "code"} onChange={value => setOnCard(value === "card")} />
          <Pick label="Shape" options={shapes} value={shape} onChange={value => setShape(value as Shape)} />
          {colours.length > 1 && <Swatches label="Colour" options={colours} value={colour} onChange={setColour} />}
          {logo && <label className="visibility-toggle"><input type="checkbox" checked={withLogo} onChange={event => setWithLogo(event.target.checked)} /><span className="toggle-track" aria-hidden="true" /><span>Logo in the middle</span></label>}
      {error && <p className="field-warning" role="alert">{error}</p>}
      <div className="qr-actions">
        <button type="button" className="save-button" onClick={() => void savePng()}>Download PNG</button>
        <button type="button" className="view-profile-button" onClick={() => download(new Blob([svg], { type: "image/svg+xml" }), `${name}.svg`)}>SVG for print</button>
      </div>
          <p className="field-hint">If you change this page&apos;s address later, printed codes stop working.</p>
        </div>
      </div>
    </div>
  </dialog>;
}

function Pick({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string; onChange: (value: string) => void }) {
  return <div className="qr-pick" role="group" aria-label={label}><small>{label}</small><span>{options.map(([id, name]) => <button key={id} type="button" className={id === value ? "active" : ""} aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>)}</span></div>;
}
