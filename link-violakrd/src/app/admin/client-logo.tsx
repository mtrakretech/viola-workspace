"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { UploadAsset } from "./image-field";
import { drawLogo, ink, logoToFile, readPicture, startLook, type Logo, type LogoUse } from "./logo-art";
import { isPageClient, logoFile, plain, useClients, type Client } from "./workspace-clients";
export type { LogoUse } from "./logo-art";

/** The open page's name, client and colours, so the pickers can suggest what fits it. */
export const PageLook = createContext<{ title: string; clientId?: string; text: string; panel: string; button: string }>({ title: "", text: "#222222", panel: "#ffffff", button: "#ffffff" });

export function ClientLogoButton({ use, target, upload, onChange, disabled }: { use: LogoUse; target: string; upload: UploadAsset; onChange: (src: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="built-in-button client-logo-button" aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(true)}>From clients</button>
    {open && <ClientLogoDialog use={use} onClose={() => setOpen(false)} onFile={file => upload(target, file, onChange)} />}
  </>;
}

/** Client tiles on middle grey: white logos and dark logos can both be seen on it. */
export function ClientTiles({ clients, picked, note, onPick }: { clients: Client[]; picked?: string; note?: (client: Client) => string; onPick: (client: Client) => void }) {
  return <div className="client-logo-grid">
    {clients.map(client => <button type="button" key={client.id} className={picked === client.id ? "active" : ""} aria-pressed={picked === undefined ? undefined : picked === client.id} onClick={() => onPick(client)}>
      <span>{client.logo ? <img src={client.logo} alt="" loading="lazy" /> : <b aria-hidden="true">{client.name.trim().charAt(0).toUpperCase()}</b>}</span>
      <small>{client.name}</small>{note?.(client) && <em>{note(client)}</em>}
    </button>)}
  </div>;
}

const titles: Record<LogoUse, string> = { tab: "Tab icon from a client", photo: "Photo from a client", icon: "Link icon from a client" };

function ClientLogoDialog({ use, onClose, onFile }: { use: LogoUse; onClose: () => void; onFile: (file: File) => void }) {
  const look = useContext(PageLook);
  const dialog = useRef<HTMLDialogElement>(null);
  const { clients, error: listError } = useClients();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Client | null>(null);
  const [logo, setLogo] = useState<Logo | null>(null);
  const [colour, setColour] = useState("");
  const [background, setBackground] = useState("");
  const [problem, setProblem] = useState("");
  const error = problem || listError;

  useEffect(() => { dialog.current?.showModal(); }, []);

  // The page's own client comes first.
  const shown = useMemo(() => (clients ?? []).filter(client => client.logo && plain(client.name).includes(plain(query)))
    .sort((a, b) => Number(isPageClient(b, look)) - Number(isPageClient(a, look))), [clients, query, look]);

  const surface = use === "icon" ? look.button : look.panel;
  const latest = useRef("");
  const pick = async (client: Client) => {
    latest.current = client.id;
    setPicked(client); setLogo(null); setProblem("");
    try {
      const read = await readPicture(logoFile(client.id));
      if (latest.current !== client.id) return;
      const start = startLook(read, use, surface, look.text);
      setColour(start.colour); setBackground(start.background); setLogo(read);
    } catch (reason) { if (latest.current === client.id) { setPicked(null); setProblem(reason instanceof Error ? reason.message : "Could not load this logo."); } }
  };

  const preview = useMemo(() => logo ? drawLogo(logo, use, colour, background) : null, [logo, use, colour, background]);
  const previewUrl = useMemo(() => preview?.toDataURL("image/png") ?? "", [preview]);

  const save = async () => {
    if (!preview || !picked) return;
    try { onFile(await logoToFile(preview, picked.name, use === "photo" && !!background)); dialog.current?.close(); }
    catch (reason) { setProblem(reason instanceof Error ? reason.message : "Could not prepare this logo."); }
  };

  const colours = [["", "Original"], ["#ffffff", "White"], [ink, "Black"], [look.text, "Page text"]];
  const backgrounds = [["", "None"], ["#ffffff", "White"], [ink, "Black"], [look.panel, "Page card"], [look.text, "Page text"]];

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
        <ClientTiles clients={shown} onPick={client => void pick(client)} />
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
        <button type="button" className="save-button client-logo-save" onClick={() => void save()}>Use this logo</button>
      </>}
    </div>
  </dialog>;
}

export function Swatches({ label, options, value, onChange }: { label: string; options: string[][]; value: string; onChange: (value: string) => void }) {
  return <div className="logo-swatches"><span className="field-label">{label}</span><div role="radiogroup" aria-label={label}>
    {options.filter(([colour], index) => options.findIndex(option => option[0] === colour) === index).map(([colour, name]) => <button type="button" role="radio" aria-checked={value === colour} className={value === colour ? "active" : ""} key={colour} onClick={() => onChange(colour)}>
      <i className={colour ? "" : "none"} style={colour ? { background: colour } : undefined} />{name}
    </button>)}
  </div></div>;
}
