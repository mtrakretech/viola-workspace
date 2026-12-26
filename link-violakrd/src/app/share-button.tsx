"use client";
import { useEffect, useRef, useState } from "react";

/**
 * A button that opens a small share panel. Used for the whole page (top right)
 * and for a single link (the three dots). `url` empty means "this page".
 */
export default function ShareButton({ url = "", title, className = "share-button", dots = false }: { url?: string; title: string; className?: string; dots?: boolean }) {
  const [target, setTarget] = useState("");
  const label = dots ? `Share ${title}` : "Share profile";
  return <>
    <button type="button" className={className} aria-label={label} aria-haspopup="dialog" onClick={() => setTarget(url || location.href)}>
      {dots
        ? <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="8" cy="3.2" r="1.25" /><circle cx="8" cy="8" r="1.25" /><circle cx="8" cy="12.8" r="1.25" /></svg>
        : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4" /><path d="M8 10H5v11h14V10h-3" /></svg>}
    </button>
    {target && <SharePanel url={target} title={title} onClose={() => setTarget("")} />}
  </>;
}

function SharePanel({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  useEffect(() => { dialog.current?.showModal(); }, []);

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setMessage("Link copied"); }
    catch { setMessage("Copy did not work. Select the link above."); }
  };
  const address = encodeURIComponent(url), text = encodeURIComponent(title);
  const apps = [
    ["WhatsApp", `https://wa.me/?text=${text}%20${address}`],
    ["Telegram", `https://t.me/share/url?url=${address}&text=${text}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${address}`],
    ["X", `https://twitter.com/intent/tweet?url=${address}&text=${text}`],
  ];
  return <dialog ref={dialog} className="share-panel" aria-label={`Share ${title}`} onClose={onClose} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
    <div className="share-panel-body">
      <header><strong>{title}</strong><button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>×</button></header>
      <p className="share-panel-url">{url}</p>
      <button type="button" className="share-panel-main" onClick={copy}>{message || "Copy link"}</button>
      <div className="share-panel-apps">{apps.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name}</a>)}</div>
      {typeof navigator !== "undefined" && "share" in navigator && <button type="button" className="share-panel-more" onClick={() => { navigator.share({ url, title }).catch(() => undefined); }}>More apps…</button>}
    </div>
  </dialog>;
}
