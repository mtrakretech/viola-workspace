"use client";
import { bioPath } from "@/lib/base-path";
import { bioMedia } from "@/lib/base-path";
import { addressHost, type PageAddress } from "@/lib/address";
import { onLive } from "@/lib/live";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { brandThemes } from "@/lib/brand";
import { colorThemes } from "@/lib/defaults";
import { ClientTiles } from "./client-logo";
import { clientPictures } from "./logo-art";
import { confirmReplace } from "./confirmReplace";
import { pageAddress } from "./page-address";
import { isPageClient, plain, useClients, type Client } from "./workspace-clients";
const QrDialog = dynamic(() => import("./qr-code"));
const AddressDialog = dynamic(() => import("./address-dialog"));

export type PageSummary = { slug: string; clientId?: string; title: string; avatar: string; links: number; updatedAt: string; views: number; clicks: number; address?: PageAddress; look: { page: string; panel: string; button: string; text: string; radius: number; photo: string; fit: string; links: string[] } };

/** Same rules as the server's toSlug(), so the address preview matches what gets saved. */
const toSlug = (value: string) => value.normalize("NFKD").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");


const fullUrl = (site: string, page: PageSummary) => pageAddress(page.slug, site, page.address);
const bare = (url: string) => url.replace(/^https?:\/\//, "");

async function call(method: string, body: unknown) {
  const res = await fetch(bioPath("/api/admin/profiles"), { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

const relative = (value: string) => {
  const time = Date.parse(value.replace(" ", "T"));
  if (!Number.isFinite(time)) return "";
  const days = Math.floor((Date.now() - time) / 86_400_000);
  if (days <= 0) return "Edited today";
  if (days === 1) return "Edited yesterday";
  if (days < 30) return `Edited ${days} days ago`;
  return `Edited ${new Date(time).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
};

export default function ClientList({ initial, site }: { initial: PageSummary[]; site: string }) {
  const [pages, setPages] = useState(initial);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [addressing, setAddressing] = useState<PageSummary | null>(null);
  const [copied, setCopied] = useState("");
  const [qr, setQr] = useState<PageSummary | null>(null);

  const reload = async () => {
    const res = await fetch(bioPath("/api/admin/profiles"), { cache: "no-store" });
    if (res.ok) setPages((await res.json()).profiles);
  };

  useEffect(() => onLive(() => { reload().catch(() => {}); }), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? pages.filter(page => page.title.toLowerCase().includes(q) || page.slug.includes(q) || page.address?.name.includes(q)) : pages;
  }, [pages, query]);

  const totals = useMemo(() => pages.reduce((sum, page) => ({ views: sum.views + page.views, clicks: sum.clicks + page.clicks }), { views: 0, clicks: 0 }), [pages]);

  const remove = async (page: PageSummary) => {
    if (!await confirmReplace(`Delete ${page.title}?`, `The page at ${bare(fullUrl(site, page))} stops working and its visit stats are removed. This cannot be undone.`, "Delete page")) return;
    setBusy(true); setError("");
    try { await call("DELETE", { slug: page.slug }); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete the page."); }
    finally { setBusy(false); }
  };

  const copy = async (page: PageSummary) => {
    try {
      await navigator.clipboard.writeText(fullUrl(site, page));
      setCopied(page.slug);
      setTimeout(() => setCopied(current => current === page.slug ? "" : current), 1600);
    } catch { /* clipboard blocked: the address is visible anyway */ }
  };

  return (
    <main className="dashboard clients-dashboard">
      <section className="dashboard-main">
        <div className="clients-content">
          <header className="clients-head">
            <div><h1>Bio pages</h1><p>One link page for each client. Visits and taps are from the last 30 days.</p></div>
            <button className="save-button" onClick={() => { setCreating(true); setError(""); }}>＋ New client page</button>
          </header>

          <dl className="clients-totals">
            <div><dt>Pages</dt><dd>{pages.length}</dd></div>
            <div><dt>Visits</dt><dd>{totals.views.toLocaleString()}</dd></div>
            <div><dt>Link taps</dt><dd>{totals.clicks.toLocaleString()}</dd></div>
          </dl>

          {creating && <NewPage pages={pages} site={site} onClose={() => setCreating(false)} />}

          {error && <p className="clients-error" role="alert">{error}</p>}

          {pages.length > 6 && <div className="clients-toolbar">
            <input className="text-input clients-search" type="search" placeholder="Search pages" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search pages" />
            <span>{filtered.length} of {pages.length}</span>
          </div>}

          <ul className="clients-grid">
            {filtered.map(page => {
              const agency = page.slug === "default", edit = `/admin?profile=${encodeURIComponent(page.slug)}`, url = fullUrl(site, page);
              return <li key={page.slug} className="page-card">
                <Link className="page-card-look" href={edit} aria-label={`Edit ${page.title}`} style={{ background: page.look.page }}>
                  <span className="page-card-sheet" style={{ background: page.look.panel, color: page.look.text }}>
                    <span className={`page-card-photo is-${page.look.photo} is-${page.look.fit}`}>{page.avatar ? <img src={bioMedia(page.avatar)} alt="" loading="lazy" /> : page.title.trim().charAt(0).toUpperCase()}</span>
                    <b>{page.title}</b>
                    {page.look.links.map((title, i) => <span className="page-card-link" key={i} style={{ background: page.look.button, borderRadius: Math.min(page.look.radius, 14) }}>{title}</span>)}
                  </span>
                </Link>
                <div className="page-card-body">
                  <div className="page-card-name"><strong>{page.title}</strong>{agency && <em className="clients-badge">Agency</em>}</div>
                  <div className="page-card-url">
                    <a href={url} target="_blank" rel="noreferrer">{bare(url)}</a>
                    <button type="button" className="clients-text-button" onClick={() => void copy(page)}>{copied === page.slug ? "Copied" : "Copy"}</button>
                    <small>{relative(page.updatedAt)}</small>
                  </div>
                  {page.address && !page.address.ready && <p className="page-card-wait">{addressHost(page.address.name)} is not switched on yet</p>}
                  <dl className="page-card-numbers">
                    <div><dt>Visits</dt><dd>{page.views.toLocaleString()}</dd></div>
                    <div><dt>Taps</dt><dd>{page.clicks.toLocaleString()}</dd></div>
                    <div><dt>Links</dt><dd>{page.links}</dd></div>
                  </dl>
                  <div className="page-card-actions">
                    <Link className="save-button" href={edit}>Edit</Link>
                    <button type="button" className="view-profile-button" aria-haspopup="dialog" onClick={() => setAddressing(page)}>Address</button>
                    <button type="button" className="view-profile-button" aria-haspopup="dialog" aria-label={`QR code for ${page.title}`} onClick={() => setQr(page)}>QR code</button>
                    {!agency && <button type="button" className="clients-icon-button danger" aria-label={`Delete ${page.title}`} title="Delete" onClick={() => void remove(page)} disabled={busy}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg></button>}
                  </div>
                </div>
              </li>;
            })}
            {!query && !creating && <li className="page-card-new"><button type="button" onClick={() => { setCreating(true); setError(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}><span aria-hidden="true">＋</span>New client page</button></li>}
            {!filtered.length && <li className="clients-empty">No page matches “{query}”.</li>}
          </ul>
        </div>
      </section>
      {addressing && <AddressDialog page={addressing} link={bare(pageAddress("default", site))} onChanged={reload} onClose={() => setAddressing(null)}
        onRename={async to => { await call("PATCH", { from: addressing.slug, to }); await reload(); }} />}
      {qr && <QrDialog title={qr.title} slug={qr.slug} address={fullUrl(site, qr)} avatar={qr.avatar} text={qr.look.text} card={qr.look.panel} onClose={() => setQr(null)} />}
    </main>
  );
}

/** New page: pick a Workspace client to fill everything in, or just type a name. */
function NewPage({ pages, site, onClose }: { pages: PageSummary[]; site: string; onClose: () => void }) {
  const { clients, error: listError } = useClients();
  const [query, setQuery] = useState("");
  const [client, setClient] = useState<Client | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  /** The client whose logo failed: the next try makes the page without it. */
  const [noLogo, setNoLogo] = useState("");
  const shownSlug = slugTouched ? slug : toSlug(title);
  const shown = (clients ?? []).filter(item => plain(item.name).includes(plain(query)));
  const hasPage = (item: Client) => pages.some(page => page.slug !== "default" && isPageClient(item, page));

  const pick = (item: Client) => {
    const again = client?.id === item.id;
    setClient(again ? null : item); setTitle(again ? "" : item.name); setSlugTouched(false); setError("");
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(""); setStep("Creating…");
    try {
      let start = {};
      if (client) {
        const colors = client.colors ? brandThemes(client.colors)[0].colors : colorThemes.find(theme => theme.id === "white")!.colors;
        let pictures = {};
        if (client.logo && noLogo !== client.id) {
          setStep("Preparing the logo…");
          try { pictures = await clientPictures(client, colors.panel, colors.text); }
          catch (reason) {
            setNoLogo(client.id);
            throw new Error(`${reason instanceof Error ? reason.message : "Could not load the logo."} Press Create page again to continue without it.`);
          }
        }
        start = { clientId: client.id, theme: colors, ...pictures };
      }
      const { slug: created } = await call("POST", { title, slug: shownSlug, ...start });
      window.location.href = bioPath(`/admin?profile=${encodeURIComponent(created)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create the page.");
      setStep("");
    }
  };

  return <form className="panel clients-create" onSubmit={create}>
    <div className="clients-create-head">
      <div><h2>New client page</h2><p>Pick a client: the name, logo, tab icon and brand colours fill in by themselves.</p></div>
      <button type="button" className="clients-icon-button" aria-label="Close" onClick={onClose}>×</button>
    </div>
    {clients === null && <p role="status" className="client-logo-note">Loading clients…</p>}
    {listError && <p className="field-warning" role="alert">{listError}</p>}
    {!!clients?.length && <div className="clients-create-pick">
      <input className="text-input" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search workspace clients" aria-label="Search workspace clients" />
      {shown.length
        ? <ClientTiles clients={shown} picked={client?.id ?? ""} note={item => hasPage(item) ? "Has a page" : ""} onPick={pick} />
        : <p className="client-logo-note">No client with this name. You can type it below.</p>}
    </div>}
    <div className="clients-create-fields">
      <label><span className="field-label">Client name</span>
        <input className="text-input" value={title} maxLength={120} placeholder="Or type a name" onChange={event => setTitle(event.target.value)} />
      </label>
      <label><span className="field-label">Page address</span>
        <span className="clients-url-input"><span>{bare(pageAddress("default", site))}/</span>
          <input className="text-input" value={shownSlug} maxLength={40} placeholder="alfarabi" onChange={event => { setSlugTouched(true); setSlug(toSlug(event.target.value)); }} />
        </span>
      </label>
      <button className="save-button" disabled={!!step || !title.trim() || !shownSlug}>{step || "Create page"}</button>
    </div>
    {error && <p className="clients-error" role="alert">{error}</p>}
  </form>;
}
