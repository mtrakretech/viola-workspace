"use client";
import { bioPath } from "@/lib/base-path";
import { bioMedia } from "@/lib/base-path";
import { onLive } from "@/lib/live";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { confirmReplace } from "./confirmReplace";

export type PageSummary = { slug: string; title: string; avatar: string; links: number; updatedAt: string; views: number; clicks: number };

/** Same rules as the server's toSlug(), so the address preview matches what gets saved. */
const toSlug = (value: string) => value.normalize("NFKD").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");


/** The public address visitors use: the configured site URL, else this server. */
function siteBase(site: string) {
  if (site) return site;
  return typeof window === "undefined" ? "" : `${window.location.origin}${bioPath("")}`;
}
const fullUrl = (site: string, slug: string) => `${siteBase(site)}${slug === "default" ? "" : `/${slug}`}` || "/";
const shortUrl = (site: string, slug: string) => fullUrl(site, slug).replace(/^https?:\/\//, "");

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
  const publicUrl = (slug: string) => shortUrl(site, slug);
  const [pages, setPages] = useState(initial);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draftSlug, setDraftSlug] = useState("");
  const [copied, setCopied] = useState("");

  const reload = async () => {
    const res = await fetch(bioPath("/api/admin/profiles"), { cache: "no-store" });
    if (res.ok) setPages((await res.json()).profiles);
  };

  useEffect(() => onLive(() => { reload().catch(() => {}); }), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? pages.filter(page => page.title.toLowerCase().includes(q) || page.slug.includes(q)) : pages;
  }, [pages, query]);

  const totals = useMemo(() => pages.reduce((sum, page) => ({ views: sum.views + page.views, clicks: sum.clicks + page.clicks }), { views: 0, clicks: 0 }), [pages]);
  const shownSlug = slugTouched ? slug : toSlug(title);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { slug: created } = await call("POST", { title, slug: shownSlug });
      window.location.href = bioPath(`/admin?profile=${encodeURIComponent(created)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the page.");
      setBusy(false);
    }
  };

  const rename = async (from: string) => {
    setBusy(true); setError("");
    try {
      await call("PATCH", { from, to: draftSlug });
      setEditing(null);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change the URL.");
    } finally { setBusy(false); }
  };

  const remove = async (page: PageSummary) => {
    if (!await confirmReplace(`Delete ${page.title}?`, `The page at ${publicUrl(page.slug)} stops working and its visit stats are removed. This cannot be undone.`, "Delete page")) return;
    setBusy(true); setError("");
    try { await call("DELETE", { slug: page.slug }); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete the page."); }
    finally { setBusy(false); }
  };

  const copy = async (page: PageSummary) => {
    try {
      await navigator.clipboard.writeText(fullUrl(site, page.slug));
      setCopied(page.slug);
      setTimeout(() => setCopied(current => current === page.slug ? "" : current), 1600);
    } catch { /* clipboard blocked: the address is visible anyway */ }
  };

  return (
    <main className="dashboard clients-dashboard">
      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="breadcrumbs"><span>Workspace</span><span>/</span><strong>Bio pages</strong></div>
          <div className="topbar-actions">
            <button className="save-button" onClick={() => { setCreating(true); setError(""); }}>+ New client page</button>
          </div>
        </header>

        <div className="clients-content">
          <div className="section-heading">
            <div>
              <p className="section-eyebrow">WORKSPACE</p>
              <h1>Bio pages</h1>
              <p>One link page per client, each at its own address. Visits and taps cover the last 30 days.</p>
            </div>
          </div>

          <div className="overview-stats clients-stats">
            <div className="stat-card"><span className="stat-icon">▦</span><div><small>PAGES</small><strong>{String(pages.length).padStart(2, "0")}</strong></div></div>
            <div className="stat-card"><span className="stat-icon">◉</span><div><small>VISITS</small><strong>{totals.views.toLocaleString()}</strong></div></div>
            <div className="stat-card"><span className="stat-icon">↗</span><div><small>LINK TAPS</small><strong>{totals.clicks.toLocaleString()}</strong></div></div>
          </div>

          {creating && <form className="panel clients-create" onSubmit={create}>
            <div className="clients-create-head">
              <div><h2>New client page</h2><p>It starts with the agency look. Change anything after.</p></div>
              <button type="button" className="clients-icon-button" aria-label="Close" onClick={() => setCreating(false)}>×</button>
            </div>
            <div className="clients-create-fields">
              <label><span className="field-label">Client name</span>
                <input className="text-input" autoFocus value={title} maxLength={120} placeholder="Al Farabi Cafe" onChange={e => setTitle(e.target.value)} />
              </label>
              <label><span className="field-label">Page address</span>
                <span className="clients-url-input"><span>{shortUrl(site, "default")}/</span>
                  <input className="text-input" value={shownSlug} maxLength={40} placeholder="alfarabi" onChange={e => { setSlugTouched(true); setSlug(toSlug(e.target.value)); }} />
                </span>
              </label>
              <button className="save-button" disabled={busy || !title.trim() || !shownSlug}>{busy ? "Creating…" : "Create page"}</button>
            </div>
          </form>}

          {error && <p className="clients-error" role="alert">{error}</p>}

          <div className="clients-toolbar">
            <input className="text-input clients-search" type="search" placeholder="Search clients" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search clients" />
            <span>{filtered.length} of {pages.length}</span>
          </div>

          <ul className="clients-list">
            {filtered.map(page => {
              const agency = page.slug === "default";
              return <li key={page.slug} className="clients-row">
                <Link className="clients-main" href={`/admin?profile=${encodeURIComponent(page.slug)}`}>
                  <span className="clients-avatar">{page.avatar ? <img src={bioMedia(page.avatar)} alt="" loading="lazy" /> : page.title.trim().charAt(0).toUpperCase()}</span>
                  <span className="clients-copy">
                    <strong>{page.title}{agency && <em className="clients-badge">Agency</em>}</strong>
                    <small>{relative(page.updatedAt)}</small>
                  </span>
                </Link>

                <div className="clients-url">
                  {editing === page.slug
                    ? <form className="clients-url-edit" onSubmit={e => { e.preventDefault(); void rename(page.slug); }}>
                        <span>/</span>
                        <input className="text-input" autoFocus value={draftSlug} maxLength={40} onChange={e => setDraftSlug(toSlug(e.target.value))} aria-label="New page address" />
                        <button className="save-button" disabled={busy || !draftSlug}>Save</button>
                        <button type="button" className="clients-text-button" onClick={() => setEditing(null)}>Cancel</button>
                      </form>
                    : <>
                        <a href={fullUrl(site, page.slug)} target="_blank" rel="noreferrer">{publicUrl(page.slug)}</a>
                        <button type="button" className="clients-text-button" onClick={() => void copy(page)}>{copied === page.slug ? "Copied" : "Copy"}</button>
                        {!agency && <button type="button" className="clients-text-button" onClick={() => { setEditing(page.slug); setDraftSlug(page.slug); setError(""); }}>Change</button>}
                      </>}
                </div>

                <dl className="clients-metrics">
                  <div><dt>Links</dt><dd>{page.links}</dd></div>
                  <div><dt>Visits</dt><dd>{page.views.toLocaleString()}</dd></div>
                  <div><dt>Taps</dt><dd>{page.clicks.toLocaleString()}</dd></div>
                </dl>

                <div className="clients-actions">
                  <Link className="view-profile-button" href={`/admin?profile=${encodeURIComponent(page.slug)}`}>Edit</Link>
                  {!agency && <button type="button" className="clients-icon-button danger" aria-label={`Delete ${page.title}`} onClick={() => void remove(page)} disabled={busy}>🗑</button>}
                </div>
              </li>;
            })}
            {!filtered.length && <li className="clients-empty">No client matches “{query}”.</li>}
          </ul>
        </div>
      </section>
    </main>
  );
}
