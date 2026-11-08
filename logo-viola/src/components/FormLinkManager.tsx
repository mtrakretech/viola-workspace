import { appPath, basePath } from '../base';
import React, { useEffect, useState } from 'react';
import { Link2, Plus, Copy, Pencil, Ban, Trash2, ShieldCheck, Clock3 } from 'lucide-react';
import { baghdadDateTime, baghdadDeadline, baghdadInput } from '../time';

type Link = { token: string; slug: string | null; label: string; revoked_at: string | null; pin_expires_at: string | null; link_expires_at: string | null };
type Action = { type: 'revoke' | 'delete'; link: Link };

export function FormLinkManager() {
  const [links, setLinks] = useState<Link[]>([]);
  const [label, setLabel] = useState('');
  const [slug, setSlug] = useState('');
  const [pin, setPin] = useState('');
  const [pinExpiry, setPinExpiry] = useState('');
  const [linkExpiry, setLinkExpiry] = useState('');
  const [clock, setClock] = useState(Date.now());
  const [editing, setEditing] = useState<Link | null>(null);
  const [confirming, setConfirming] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const url = (link: Link) => `${window.location.origin}${basePath}/form/${link.slug || link.token}`;

  useEffect(() => {
    fetch(appPath('/api/admin/form-links'), { credentials: 'same-origin' })
      .then((response) => response.json()).then((result) => setLinks(result.links || []))
      .catch(() => setError('Could not load private links.'));
    const timer = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const remaining = (value: string) => {
    const minutes = Math.ceil((new Date(value).getTime() - clock) / 60000);
    if (minutes <= 0) return 'expired';
    if (minutes < 60) return `in ${minutes} min`;
    if (minutes < 1440) return `in ${Math.ceil(minutes / 60)} hr`;
    return `in ${Math.ceil(minutes / 1440)} days`;
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const response = await fetch(appPath(editing ? `/api/admin/form-links/${editing.token}` : '/api/admin/form-links'), {
        method: editing ? 'PATCH' : 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label, slug, pin, pinExpiresAt: baghdadDeadline(pinExpiry), linkExpiresAt: baghdadDeadline(linkExpiry) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save link');
      if (editing) setLinks((current) => current.map((link) => link.token === editing.token ? result.link : link));
      else setLinks((current) => [result.link, ...current]);
      setEditing(null); setLabel(''); setSlug(''); setPin(''); setPinExpiry(''); setLinkExpiry('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save link'); }
    finally { setBusy(false); }
  };

  const execute = async () => {
    if (!confirming) return;
    setBusy(true); setError('');
    const { type, link } = confirming;
    try {
      const response = await fetch(appPath(`/api/admin/form-links/${link.token}${type === 'delete' ? '/permanent' : ''}`), { method: 'DELETE', credentials: 'same-origin' });
      if (!response.ok) throw new Error((await response.json()).error || 'Action failed');
      setLinks((current) => type === 'delete' ? current.filter((item) => item.token !== link.token) : current.map((item) => item.token === link.token ? { ...item, revoked_at: new Date().toISOString() } : item));
      setConfirming(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Action failed'); }
    finally { setBusy(false); }
  };

  return <section className="link-manager max-w-5xl mx-auto mt-7 overflow-hidden rounded-2xl border border-white/10 bg-[#16131f] text-zinc-100 shadow-xl">
    <header className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-6"><div className="flex gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e5d49c]/20 bg-[#30251c] text-[#f4e8be]"><Link2 size={19} /></div><div><h2 className="text-base font-bold text-white">Private questionnaire links</h2><p className="mt-1 text-xs leading-5 text-zinc-400">Create secure links and manage client access.</p></div></div><span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-400">{links.length} {links.length === 1 ? 'link' : 'links'}</span></header>
    <div className="p-5 sm:p-6"><h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white"><Plus size={16} className="text-[#e8d79f]" />{editing ? `Edit ${editing.label}` : 'Create a client link'}</h3>
    <form onSubmit={save} className="link-form grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
      <label className="lg:col-span-2">Client label<input aria-label="Client label" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="e.g. Acme Studio" /></label>
      <label className="lg:col-span-2">Custom URL <span>(optional)</span><input aria-label="Custom URL slug" value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} placeholder="e.g. acme-studio" /></label>
      <label className="lg:col-span-2">{editing ? 'New PIN (optional)' : '6-digit PIN'}<input aria-label="6-digit PIN" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="••••••" inputMode="numeric" pattern={editing && !pin ? undefined : '[0-9]{6}'} maxLength={6} required={!editing} /></label>
      <label className="lg:col-span-3">PIN expires <span>(optional)</span><input aria-label="PIN expires at Baghdad time" type="datetime-local" value={pinExpiry} onChange={(event) => setPinExpiry(event.target.value)} /></label>
      <label className="lg:col-span-3">Link deactivates <span>(optional)</span><input aria-label="Link deactivates at Baghdad time" type="datetime-local" value={linkExpiry} onChange={(event) => setLinkExpiry(event.target.value)} /></label>
      <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2 lg:col-span-6"><p className="flex max-w-xl items-start gap-2 text-xs leading-5 text-zinc-400"><Clock3 size={15} className="mt-0.5 shrink-0" />Times are in Baghdad. Leave blank for no expiry. An expired PIN ends access; link deactivation also protects saved drafts.</p><div className="flex gap-2">{editing && <button type="button" onClick={() => { setEditing(null); setLabel(''); setSlug(''); setPin(''); setPinExpiry(''); setLinkExpiry(''); }} className="link-action">Cancel</button>}<button disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#f4e8be] px-4 text-xs font-bold text-[#17130c] hover:bg-[#fff2c7] disabled:opacity-50"><Plus size={15} />{editing ? 'Save changes' : 'Create link'}</button></div></div>
    </form>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-400/10 p-3 text-sm text-rose-300">{error}</p>}</div>
    <div className="border-t border-white/10 px-5 py-5 sm:px-6"><h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white"><ShieldCheck size={16} className="text-[#e8d79f]" />Your links</h3>
    {links.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-500">No links yet. Create one to share a questionnaire.</p>}
    <div className="space-y-3">{links.map((link) => <div key={link.token} className="rounded-xl border border-white/[0.08] bg-[#100e17] p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-zinc-100">{link.label}</span>
      <span className={`rounded-full px-2 py-1 text-xs ${link.revoked_at || (link.link_expires_at && new Date(link.link_expires_at).getTime() <= clock) ? 'bg-stone-100 text-stone-600' : link.pin_expires_at && new Date(link.pin_expires_at).getTime() <= clock ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>{link.revoked_at ? 'Revoked' : link.link_expires_at && new Date(link.link_expires_at).getTime() <= clock ? 'Deactivated' : link.pin_expires_at && new Date(link.pin_expires_at).getTime() <= clock ? 'PIN expired' : 'Active'}</span>
      {link.pin_expires_at && <span className="text-xs text-zinc-500" title={`${baghdadDateTime(link.pin_expires_at)} Baghdad`}>PIN {remaining(link.pin_expires_at)}</span>}
      {link.link_expires_at && <span className="text-xs text-zinc-500" title={`${baghdadDateTime(link.link_expires_at)} Baghdad`}>Link {remaining(link.link_expires_at)}</span>}</div>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center"><input aria-label={`URL for ${link.label}`} readOnly value={url(link)} onFocus={(event) => event.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-white/[0.07] bg-[#1a1723] px-3 py-2.5 text-xs text-zinc-400" /><div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => navigator.clipboard.writeText(url(link)).then(() => { setCopied(link.token); window.setTimeout(() => setCopied(null), 2000); }).catch(() => setError('Select the URL field to copy it.'))} className="link-action"><Copy size={14} />{copied === link.token ? 'Copied' : 'Copy'}</button>
      {!link.revoked_at && <button type="button" onClick={() => { setEditing(link); setLabel(link.label); setSlug(link.slug || ''); setPin(''); setPinExpiry(baghdadInput(link.pin_expires_at)); setLinkExpiry(baghdadInput(link.link_expires_at)); setError(''); }} className="link-action"><Pencil size={14} />Edit</button>}
      {!link.revoked_at && <button type="button" onClick={() => setConfirming({ type: 'revoke', link })} className="link-action"><Ban size={14} />Revoke</button>}
      <button type="button" onClick={() => setConfirming({ type: 'delete', link })} className="link-action hover:!text-rose-300"><Trash2 size={14} />Delete</button>
    </div></div></div>)}</div></div>
    {confirming && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="presentation" onClick={() => setConfirming(null)}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="link-dialog-title" className="w-full max-w-md bg-[#191620] text-white border border-white/10 rounded-2xl p-6 shadow-2xl space-y-4" onClick={(event) => event.stopPropagation()}>
        <img src={appPath('/Viola-Logo.png')} alt="" className="w-12 h-12 object-contain" />
        <h3 id="link-dialog-title" className="text-xl font-serif font-bold">{confirming.type === 'delete' ? 'Delete this link permanently?' : 'Revoke access to this link?'}</h3>
        <p className="text-zinc-400 text-sm">{confirming.type === 'delete' ? `“${confirming.link.label}” and its saved draft will be removed. Submitted briefs stay safe.` : `“${confirming.link.label}” will stop opening immediately; its saved draft remains until you delete the link.`}</p>
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setConfirming(null)} className="rounded-lg border px-4 py-2">Cancel</button><button type="button" disabled={busy} onClick={execute} className="rounded-lg bg-red-700 text-white px-4 py-2 disabled:opacity-50">{busy ? 'Working…' : confirming.type === 'delete' ? 'Delete link' : 'Revoke link'}</button></div>
      </div>
    </div>}
  </section>;
}
