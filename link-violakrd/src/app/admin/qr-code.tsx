"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import qrcode from "qrcode-generator";
import { bioMedia } from "@/lib/base-path";
import { contrast } from "@/lib/brand";
import { Swatches } from "./client-logo";
import { ink, readPicture, type Logo } from "./logo-art";

const quiet = 4; // Empty squares around the code: scanners need them.

/** The code as an SVG drawing. High error correction keeps it readable under the logo. */
function qrSvg(address: string, colour: string, logo: Logo | null) {
  const code = qrcode(0, "H");
  code.addData(address);
  code.make();
  const count = code.getModuleCount(), size = count + quiet * 2;
  // An odd number of squares keeps the logo's white plate centred on the grid.
  let hole = logo ? Math.floor(count * .25) : 0;
  if (hole && hole % 2 === 0) hole--;
  const from = (count - hole) / 2, to = from + hole;
  let path = "";
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
    if (!code.isDark(y, x) || (hole && x >= from && x < to && y >= from && y < to)) continue;
    let end = x + 1;
    while (end < count && code.isDark(y, end) && !(hole && end >= from && end < to && y >= from && y < to)) end++;
    path += `M${x + quiet} ${y + quiet}h${end - x}v1h-${end - x}z`;
    x = end - 1;
  }
  let picture = "";
  if (logo) {
    const canvas = document.createElement("canvas");
    canvas.width = logo.image.width; canvas.height = logo.image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(logo.image, 0, 0);
    // A pale logo would vanish on the white plate: give it the code's colour.
    if (!logo.solid && logo.light > .72) { context.globalCompositeOperation = "source-in"; context.fillStyle = colour; context.fillRect(0, 0, canvas.width, canvas.height); }
    const room = hole - 1;
    const data = canvas.toDataURL("image/png");
    // Older print programs only know the xlink form.
    picture = `<image x="${quiet + from + .5}" y="${quiet + from + .5}" width="${room}" height="${room}" href="${data}" xlink:href="${data}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${size} ${size}" width="1600" height="1600"><rect width="${size}" height="${size}" fill="#ffffff"/><path d="${path}" fill="${colour}" shape-rendering="crispEdges"/>${picture}</svg>`;
}

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export default function QrDialog({ title, slug, address, avatar, text, onClose }: { title: string; slug: string; address: string; avatar: string; /** The page's text colour, offered when dark enough to scan. */ text?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [logo, setLogo] = useState<Logo | null>(null);
  const [withLogo, setWithLogo] = useState(true);
  const [colour, setColour] = useState(ink);
  const [error, setError] = useState("");

  useEffect(() => {
    dialog.current?.showModal();
    // Without a photo, or when it cannot be read, the code simply has no logo.
    if (avatar) readPicture(bioMedia(avatar)).then(setLogo).catch(() => {});
  }, [avatar]);

  const svg = useMemo(() => qrSvg(address, colour, withLogo ? logo : null), [address, colour, withLogo, logo]);
  const source = useMemo(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, [svg]);
  const name = `${slug === "default" ? "bio-link" : slug}-qr`;

  const savePng = async () => {
    setError("");
    try {
      const image = new Image(); image.src = source; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1600;
      canvas.getContext("2d")!.drawImage(image, 0, 0, 1600, 1600);
      const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/png"));
      if (!blob) throw new Error();
      download(blob, `${name}.png`);
    } catch { setError("Could not make the picture. Try the SVG file."); }
  };

  const colours = [[ink, "Black"], ...(text && contrast(text, "#ffffff") >= 5 ? [[text, "Page colour"]] : [])];
  return <dialog ref={dialog} className="client-logo-dialog qr-dialog" aria-label={`QR code for ${title}`} onClose={onClose} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
    <div className="client-logo-body">
      <header><strong>QR code · {title}</strong><button type="button" className="client-logo-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button></header>
      <div className="qr-preview"><img src={source} alt={`QR code that opens ${address}`} /></div>
      <p className="client-logo-note qr-address">{address.replace(/^https?:\/\//, "")}</p>
      {colours.length > 1 && <Swatches label="Colour" options={colours} value={colour} onChange={setColour} />}
      {logo && <label className="visibility-toggle"><input type="checkbox" checked={withLogo} onChange={event => setWithLogo(event.target.checked)} /><span className="toggle-track" aria-hidden="true" /><span>Logo in the middle</span></label>}
      {error && <p className="field-warning" role="alert">{error}</p>}
      <div className="qr-actions">
        <button type="button" className="save-button" onClick={() => void savePng()}>Download PNG</button>
        <button type="button" className="view-profile-button" onClick={() => download(new Blob([svg], { type: "image/svg+xml" }), `${name}.svg`)}>SVG for print</button>
      </div>
      <p className="field-hint">If you change this page&apos;s address later, printed codes stop working.</p>
    </div>
  </dialog>;
}
