"use client";
import { useEffect, useRef, useState } from "react";
import { addressDomain, addressHost, type PageAddress } from "@/lib/address";
import { bioPath } from "@/lib/base-path";

type Page = { slug: string; title: string; address?: PageAddress };
/** Typing keeps a dash at the end; saving tidies it. */
const typed = (value: string) => value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40);

/** Both addresses of a page: its short one (zofia.violakrd.com) and its link under the Workspace. */
export default function AddressDialog({ page, link, onRename, onChanged, onClose }: { page: Page; /** The Workspace address in front of the page's own part. */ link: string; onRename: (to: string) => Promise<void>; onChanged: () => Promise<void>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [address, setAddress] = useState(page.address);
  const [name, setName] = useState(page.address?.name ?? "");
  const [slug, setSlug] = useState(page.slug);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const agency = page.slug === "default";
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function run(step: string, work: () => Promise<void>) {
    setBusy(step); setError("");
    try { await work(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Something went wrong. Try again."); }
    finally { setBusy(""); }
  }
  /** Without a name it only asks again whether the address works. */
  const send = (step: string, next?: string) => run(step, async () => {
    const response = await fetch(bioPath("/api/admin/address"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: page.slug, ...(next === undefined ? {} : { name: next }) }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went wrong. Try again.");
    setAddress(data.address ?? undefined); setName(data.address?.name ?? "");
    await onChanged();
  });

  return <dialog ref={dialog} className="client-logo-dialog address-dialog" aria-label={`Address of ${page.title}`} onClose={onClose} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
    <div className="client-logo-body">
      <header><strong>Address · {page.title}</strong><button type="button" className="client-logo-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button></header>

      <form className="address-part" onSubmit={event => { event.preventDefault(); void send("save", name); }}>
        <strong>Short address</strong>
        <p>Easy to remember, and best for QR codes and Instagram.</p>
        <div className="address-row">
          <span className="address-input"><input className="text-input" value={name} maxLength={40} placeholder={agency ? "links" : page.slug.split("-")[0]} aria-label="Short address" autoCapitalize="none" spellCheck={false} onChange={event => setName(typed(event.target.value))} /><span>.{addressDomain}</span></span>
          <button className="save-button" disabled={!!busy || !name || name === address?.name}>{busy === "save" ? "Saving…" : "Save"}</button>
        </div>
        {address && <div className={`address-state${address.ready ? " is-ready" : ""}`} role="status">
          <i aria-hidden="true" />
          <span>{address.ready ? <>Works: <a href={`https://${addressHost(address.name)}`} target="_blank" rel="noreferrer">{addressHost(address.name)}</a></> : <><b>{addressHost(address.name)} is saved but not switched on yet.</b> Add it in Hostinger: Subdomains of {addressDomain}, folder <code>bio-sites</code>. Up to an hour later, press Check again. Until then the page keeps its other address.</>}</span>
        </div>}
        {address && <div className="address-actions">
          <button type="button" className="built-in-button" disabled={!!busy} onClick={() => void send("check")}>{busy === "check" ? "Checking…" : "Check again"}</button>
          <button type="button" className="built-in-button" disabled={!!busy} onClick={() => void send("remove", "")}>{busy === "remove" ? "Removing…" : "Remove"}</button>
        </div>}
      </form>

      <form className="address-part" onSubmit={event => { event.preventDefault(); void run("rename", async () => { await onRename(slug); dialog.current?.close(); }); }}>
        <strong>Workspace address</strong>
        <p>{agency ? "The agency page always has this address." : "Always works. If you change it, links and QR codes with the old one stop working."}</p>
        {agency ? <span className="address-fixed">{link}</span> : <div className="address-row">
          <span className="address-input"><span>{link}/</span><input className="text-input" value={slug} maxLength={40} aria-label="Workspace address" autoCapitalize="none" spellCheck={false} onChange={event => setSlug(typed(event.target.value))} /></span>
          <button className="save-button" disabled={!!busy || !slug || slug === page.slug}>{busy === "rename" ? "Saving…" : "Save"}</button>
        </div>}
      </form>
      {error && <p className="field-warning" role="alert">{error}</p>}
    </div>
  </dialog>;
}
