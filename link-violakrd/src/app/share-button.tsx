"use client";
export default function ShareButton() {
  return <button className="share-button" aria-label="Share profile" onClick={() => { if (navigator.share) void navigator.share({ url: location.href, title: document.title }); else void navigator.clipboard?.writeText(location.href); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4"/><path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg></button>;
}
