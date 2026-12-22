import { appPath, basePath } from '../base';
import React, { useEffect, useState } from 'react';
import { Link2, Plus, Copy, Pencil, Ban, Trash2, ShieldCheck, Clock3 } from 'lucide-react';
import { onLive } from '../live';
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
    const load = () => fetch(appPath('/api/admin/form-links'), { credentials: 'same-origin' })
      .then((response) => response.json()).then((result) => setLinks(result.links || []));
    load().catch(() => setError('Could not load private links.'));
    const stopLive = onLive(() => { load().catch(() => {}); });
    const timer = setInterval(() => setClock(Date.now()), 30000);
    return () => { clearInterval(timer); stopLive(); };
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

  return <section className="link-manager max-w-5xl mx-auto mt-7 overflow-hidden rounded-2xl border border-white/10 bg-[var(--ui-color-da4b6b59e8,#191919)] text-zinc-100 shadow-xl">
    <header className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-6"><div className="flex gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--ui-color-d385307040,#e5d49c)]/20 bg-[var(--ui-color-728e7880b9,#30251c)] text-[var(--ui-color-24afd39ef2,#f4e8be)]"><Link2 size={19} /></div><div><h2 className="text-base font-bold text-white" data-ui-copy="copy-a9beaaefcfba">Private questionnaire links</h2><p className="mt-1 text-xs leading-5 text-zinc-400" data-ui-copy="copy-3d1a889f49d8">Create secure links and manage client access.</p></div></div><span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-400">{links.length} {links.length === 1 ? <span data-ui-copy="copy-5d2e5563bc23">{"link"}</span> : <span data-ui-copy="copy-172d3905e281">{"links"}</span>}</span></header>
    <div className="p-5 sm:p-6"><h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white"><Plus size={16} className="text-[var(--ui-color-72f9dd439e,#e8d79f)]" />{editing ? `Edit ${editing.label}` : <span data-ui-copy="copy-cad38d81aa1c">{"Create a client link"}</span>}</h3>
    <form onSubmit={save} className="link-form grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
      <label className="lg:col-span-2"><span data-ui-copy="copy-e05aa256a969">Client label</span><input aria-label="Client label" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="e.g. Acme Studio" data-ui-placeholder="copy-622e0727c8b8" data-ui-aria-label="copy-1eae3ef246f5" /></label>
      <label className="lg:col-span-2"><span data-ui-copy="copy-93267d234666">Custom URL </span><span data-ui-copy="copy-e8eb7f4faf7d">(optional)</span><input aria-label="Custom URL slug" value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} placeholder="e.g. acme-studio" data-ui-placeholder="copy-589452f57559" data-ui-aria-label="copy-0a22d97ef874" /></label>
      <label className="lg:col-span-2">{editing ? <span data-ui-copy="copy-d7eb89e2438f">{"New PIN (optional)"}</span> : <span data-ui-copy="copy-0508cdc49590">{"6-digit PIN"}</span>}<input aria-label="6-digit PIN" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="••••••" inputMode="numeric" pattern={editing && !pin ? undefined : '[0-9]{6}'} maxLength={6} required={!editing} data-ui-placeholder="copy-ec988c6368d0" data-ui-aria-label="copy-9b295bb8267e" /></label>
      <label className="lg:col-span-3"><span data-ui-copy="copy-3c9deeb61423">PIN expires </span><span data-ui-copy="copy-e8eb7f4faf7d">(optional)</span><input aria-label="PIN expires at Baghdad time" type="datetime-local" value={pinExpiry} onChange={(event) => setPinExpiry(event.target.value)} data-ui-aria-label="copy-b3ee6dc244b5" /></label>
      <label className="lg:col-span-3"><span data-ui-copy="copy-56149f8436fb">Link deactivates </span><span data-ui-copy="copy-e8eb7f4faf7d">(optional)</span><input aria-label="Link deactivates at Baghdad time" type="datetime-local" value={linkExpiry} onChange={(event) => setLinkExpiry(event.target.value)} data-ui-aria-label="copy-7ccd445c4649" /></label>
      <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2 lg:col-span-6"><p className="flex max-w-xl items-start gap-2 text-xs leading-5 text-zinc-400"><Clock3 size={15} className="mt-0.5 shrink-0" /><span data-ui-copy="copy-f38fbb67ff02">Times are in Baghdad. Leave blank for no expiry. An expired PIN ends access; link deactivation also protects saved drafts.</span></p><div className="flex gap-2">{editing && <button type="button" onClick={() => { setEditing(null); setLabel(''); setSlug(''); setPin(''); setPinExpiry(''); setLinkExpiry(''); }} className="link-action" data-ui-copy="copy-f978fb4cd8c6">Cancel</button>}<button disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--ui-color-24afd39ef2,#f4e8be)] px-4 text-xs font-bold text-[var(--ui-color-0f114e49ed,#17130c)] hover:bg-[var(--ui-color-ca7965ccf1,#fff2c7)] disabled:opacity-50"><Plus size={15} />{editing ? <span data-ui-copy="copy-250ecc1d4003">{"Save changes"}</span> : <span data-ui-copy="copy-bcce62784f3f">{"Create link"}</span>}</button></div></div>
    </form>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-400/10 p-3 text-sm text-rose-300">{error}</p>}</div>
    <div className="border-t border-white/10 px-5 py-5 sm:px-6"><h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white"><ShieldCheck size={16} className="text-[var(--ui-color-72f9dd439e,#e8d79f)]" /><span data-ui-copy="copy-eb5357c1d366">Your links</span></h3>
    {links.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-500" data-ui-copy="copy-455244270732">No links yet. Create one to share a questionnaire.</p>}
    <div className="space-y-3">{links.map((link) => <div key={link.token} className="rounded-xl border border-white/[0.08] bg-[var(--ui-color-1c2d6f158c,#121212)] p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-zinc-100">{link.label}</span>
      <span className={`rounded-full px-2 py-1 text-xs ${link.revoked_at || (link.link_expires_at && new Date(link.link_expires_at).getTime() <= clock) ? 'bg-stone-100 text-stone-600' : link.pin_expires_at && new Date(link.pin_expires_at).getTime() <= clock ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>{link.revoked_at ? <span data-ui-copy="copy-35c3338721ba">{"Revoked"}</span> : link.link_expires_at && new Date(link.link_expires_at).getTime() <= clock ? <span data-ui-copy="copy-fbb97ed9ee96">{"Deactivated"}</span> : link.pin_expires_at && new Date(link.pin_expires_at).getTime() <= clock ? <span data-ui-copy="copy-28e17f389416">{"PIN expired"}</span> : <span data-ui-copy="copy-daa681882c8c">{"Active"}</span>}</span>
      {link.pin_expires_at && <span className="text-xs text-zinc-500" title={`${baghdadDateTime(link.pin_expires_at)} Baghdad`}><span data-ui-copy="copy-ed517c5e2a50">PIN </span>{remaining(link.pin_expires_at)}</span>}
      {link.link_expires_at && <span className="text-xs text-zinc-500" title={`${baghdadDateTime(link.link_expires_at)} Baghdad`}><span data-ui-copy="copy-f9c24e1f4c86">Link </span>{remaining(link.link_expires_at)}</span>}</div>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center"><input aria-label={`URL for ${link.label}`} readOnly value={url(link)} onFocus={(event) => event.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-white/[0.07] bg-[var(--ui-color-901281d5e4,#1d1d1d)] px-3 py-2.5 text-xs text-zinc-400" /><div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => navigator.clipboard.writeText(url(link)).then(() => { setCopied(link.token); window.setTimeout(() => setCopied(null), 2000); }).catch(() => setError('Select the URL field to copy it.'))} className="link-action"><Copy size={14} />{copied === link.token ? <span data-ui-copy="copy-388e8e6a2146">{"Copied"}</span> : <span data-ui-copy="copy-828a4165d4ac">{"Copy"}</span>}</button>
      {!link.revoked_at && <button type="button" onClick={() => { setEditing(link); setLabel(link.label); setSlug(link.slug || ''); setPin(''); setPinExpiry(baghdadInput(link.pin_expires_at)); setLinkExpiry(baghdadInput(link.link_expires_at)); setError(''); }} className="link-action"><Pencil size={14} /><span data-ui-copy="copy-1803c71d1590">Edit</span></button>}
      {!link.revoked_at && <button type="button" onClick={() => setConfirming({ type: 'revoke', link })} className="link-action"><Ban size={14} /><span data-ui-copy="copy-ceb4ba5a41e7">Revoke</span></button>}
      <button type="button" onClick={() => setConfirming({ type: 'delete', link })} className="link-action hover:!text-rose-300"><Trash2 size={14} /><span data-ui-copy="copy-b44c6a17b652">Delete</span></button>
    </div></div></div>)}</div></div>
    {confirming && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="presentation" onClick={() => setConfirming(null)}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="link-dialog-title" className="w-full max-w-md bg-[var(--ui-color-c4f5c36628,#1b1b1b)] text-white border border-white/10 rounded-2xl p-6 shadow-2xl space-y-4" onClick={(event) => event.stopPropagation()}>
        <img src={appPath('/Viola-Logo.png')} alt="" className="w-12 h-12 object-contain" />
        <h3 id="link-dialog-title" className="text-xl font-serif font-bold">{confirming.type === 'delete' ? <span data-ui-copy="copy-8bd9a865eb32">{"Delete this link permanently?"}</span> : <span data-ui-copy="copy-18a490604905">{"Revoke access to this link?"}</span>}</h3>
        <p className="text-zinc-400 text-sm">{confirming.type === 'delete' ? `“${confirming.link.label}” and its saved draft will be removed. Submitted briefs stay safe.` : `“${confirming.link.label}” will stop opening immediately; its saved draft remains until you delete the link.`}</p>
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setConfirming(null)} className="rounded-lg border px-4 py-2" data-ui-copy="copy-f978fb4cd8c6">Cancel</button><button type="button" disabled={busy} onClick={execute} className="rounded-lg bg-red-700 text-white px-4 py-2 disabled:opacity-50">{busy ? <span data-ui-copy="copy-bef689d12ccf">{"Working…"}</span> : confirming.type === 'delete' ? <span data-ui-copy="copy-a7d7a70dc238">{"Delete link"}</span> : <span data-ui-copy="copy-96d7dfe0be4b">{"Revoke link"}</span>}</button></div>
      </div>
    </div>}
  </section>;
}
