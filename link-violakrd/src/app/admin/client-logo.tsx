"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { bioPath } from "@/lib/base-path";
import type { UploadAsset } from "./image-field";

type Client = { id: string; name: string; /** Small copy on this address; empty on localhost, where our own route serves it. */ logo: string };
const logoFile = (id: string) => bioPath(`/api/admin/client-logos?id=${encodeURIComponent(id)}`);
/** Where the picture goes: the browser tab, the photo circle, or a link button. */
export type LogoUse = "tab" | "photo" | "icon";

/** The open page's name and colours, so the picker can suggest what fits it. */
export const PageLook = createContext({ title: "", text: "#222222", panel: "#ffffff", button: "#ffffff" });

const plain = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const light = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
};

/** The logo without the empty space around it, and how light its colours are. */
async function readLogo(id: string) {
  const response = await fetch(logoFile(id));
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Could not load this logo.");
  const bitmap = await createImageBitmap(await response.blob());
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  let left = width, top = height, right = -1, bottom = -1, sum = 0, weight = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, alpha = data[i + 3];
    if (alpha < 12) continue;
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
    sum += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255 * alpha; weight += alpha;
  }
  if (right < 0) throw new Error("This logo is empty.");
  const cut = document.createElement("canvas");
  cut.width = right - left + 1; cut.height = bottom - top + 1;
  cut.getContext("2d")!.drawImage(canvas, left, top, cut.width, cut.height, 0, 0, cut.width, cut.height);
  // A logo that fills its whole box is a picture: recolouring it would leave a plain block.
  return { image: cut, light: sum / weight, solid: weight / 255 > cut.width * cut.height * .97 };
}
type Logo = Awaited<ReturnType<typeof readLogo>>;

/** A square picture: the logo in the middle, recoloured and on a background when asked. */
function draw(logo: Logo, use: LogoUse, colour: string, background: string) {
  const size = use === "tab" ? 256 : 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  const room = size * (background ? (use === "photo" ? .64 : .76) : .98);
  const scale = Math.min(room / logo.image.width, room / logo.image.height);
  const width = logo.image.width * scale, height = logo.image.height * scale;
  context.drawImage(logo.image, (size - width) / 2, (size - height) / 2, width, height);
  if (colour) { context.globalCompositeOperation = "source-in"; context.fillStyle = colour; context.fillRect(0, 0, size, size); }
  if (background) {
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = background;
    context.beginPath();
    // The photo is cut to its own shape by the page; the others get round corners here.
    if (use === "photo") context.rect(0, 0, size, size); else context.roundRect(0, 0, size, size, size * .22);
    context.fill();
  }
  return canvas;
}

export function ClientLogoButton({ use, target, upload, onChange, disabled }: { use: LogoUse; target: string; upload: UploadAsset; onChange: (src: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="built-in-button client-logo-button" aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(true)}>From clients</button>
    {open && <ClientLogoDialog use={use} onClose={() => setOpen(false)} onFile={file => upload(target, file, onChange)} />}
  </>;
}

const titles: Record<LogoUse, string> = { tab: "Tab icon from a client", photo: "Photo from a client", icon: "Link icon from a client" };

function ClientLogoDialog({ use, onClose, onFile }: { use: LogoUse; onClose: () => void; onFile: (file: File) => void }) {
  const look = useContext(PageLook);
  const dialog = useRef<HTMLDialogElement>(null);
  const [clients, setClients] = useState<Client[] | null>(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Client | null>(null);
  const [logo, setLogo] = useState<Logo | null>(null);
  const [colour, setColour] = useState("");
  const [background, setBackground] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    dialog.current?.showModal();
    fetch(bioPath("/api/admin/client-logos"), { cache: "no-store" })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setClients(data.clients); })
      .catch(reason => { setClients([]); setError(reason instanceof Error && reason.message ? reason.message : "Could not load the client logos."); });
  }, []);

  // The page's own client comes first.
  const shown = useMemo(() => {
    const own = plain(look.title), wanted = plain(query);
    const mine = (client: Client) => own.length > 2 && (plain(client.name).includes(own) || own.includes(plain(client.name)));
    return (clients ?? []).filter(client => plain(client.name).includes(wanted)).sort((a, b) => Number(mine(b)) - Number(mine(a)));
  }, [clients, query, look.title]);

  const surface = use === "icon" ? look.button : look.panel;
  const latest = useRef("");
  const pick = async (client: Client) => {
    latest.current = client.id;
    setPicked(client); setLogo(null); setError("");
    try {
      const read = await readLogo(client.id);
      if (latest.current !== client.id) return;
      // Start with a choice that can be seen: many logos are white on nothing.
      const pale = read.light > .72;
      if (use === "tab") { setColour(""); setBackground(read.solid ? "" : pale ? "#17131b" : "#ffffff"); }
      else { setBackground(""); setColour(!read.solid && Math.abs(read.light - light(surface)) < .3 ? look.text : ""); }
      setLogo(read);
    } catch (reason) { if (latest.current === client.id) { setPicked(null); setError(reason instanceof Error ? reason.message : "Could not load this logo."); } }
  };

  const preview = useMemo(() => logo ? draw(logo, use, colour, background) : null, [logo, use, colour, background]);
  const previewUrl = useMemo(() => preview?.toDataURL("image/png") ?? "", [preview]);

  const save = () => {
    if (!preview || !picked) return;
    // A photo with a background fills its circle, which is how the page treats a JPG.
    const jpg = use === "photo" && !!background;
    const name = `${plain(picked.name) || "client"}-logo.${jpg ? "jpg" : "png"}`;
    preview.toBlob(blob => {
      if (!blob) { setError("Could not prepare this logo."); return; }
      onFile(new File([blob], name, { type: blob.type }));
      dialog.current?.close();
    }, jpg ? "image/jpeg" : "image/png", .94);
  };

  const colours = [["", "Original"], ["#ffffff", "White"], ["#17131b", "Black"], [look.text, "Page text"]];
  const backgrounds = [["", "None"], ["#ffffff", "White"], ["#17131b", "Black"], [look.panel, "Page card"], [look.text, "Page text"]];

  return <dialog ref={dialog} className="client-logo-dialog" aria-label={titles[use]} onClose={onClose} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
    <div className="client-logo-body">
      <header>
        {picked && <button type="button" className="client-logo-back" onClick={() => { latest.current = ""; setPicked(null); }}>← Clients</button>}
        <strong>{picked ? picked.name : titles[use]}</strong>
        <button type="button" className="client-logo-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
      </header>
      {error && <p className="field-warning" role="alert">{error}</p>}

      {!picked && <>
        <input className="text-input" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search clients" aria-label="Search clients" />
        {clients === null && <p role="status" className="client-logo-note">Loading clients…</p>}
        {clients !== null && !shown.length && !error && <p className="client-logo-note">{query ? "No client with this name." : "No client logos here yet."}</p>}
        <div className="client-logo-grid">
          {shown.map(client => <button type="button" key={client.id} onClick={() => void pick(client)}>
            <span><img src={client.logo || logoFile(client.id)} alt="" loading="lazy" /></span><small>{client.name}</small>
          </button>)}
        </div>
      </>}

      {picked && !logo && <p role="status" className="client-logo-note">Opening the logo…</p>}
      {picked && logo && <>
        <div className={`client-logo-preview is-${use}`} style={{ background: use === "tab" ? "#dee1e6" : surface }}>
          {use === "tab"
            ? <span className="tab-sample"><img src={previewUrl} alt="Preview" /><span>{look.title || picked.name}</span></span>
            : <img src={previewUrl} alt="Preview" />}
        </div>
        {!logo.solid && <Swatches label="Logo colour" options={colours} value={colour} onChange={setColour} />}
        <Swatches label="Background" options={backgrounds} value={background} onChange={setBackground} />
        <button type="button" className="save-button client-logo-save" onClick={save}>Use this logo</button>
      </>}
    </div>
  </dialog>;
}

function Swatches({ label, options, value, onChange }: { label: string; options: string[][]; value: string; onChange: (value: string) => void }) {
  return <div className="logo-swatches"><span className="field-label">{label}</span><div role="radiogroup" aria-label={label}>
    {options.filter(([colour], index) => options.findIndex(option => option[0] === colour) === index).map(([colour, name]) => <button type="button" role="radio" aria-checked={value === colour} className={value === colour ? "active" : ""} key={colour} onClick={() => onChange(colour)}>
      <i className={colour ? "" : "none"} style={colour ? { background: colour } : undefined} />{name}
    </button>)}
  </div></div>;
}
