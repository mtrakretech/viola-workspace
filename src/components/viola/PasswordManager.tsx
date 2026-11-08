import React, { useEffect, useState } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

type Entry = { id?: number; name: string; url: string; email: string; password: string; codes: string; twoFactor: string };
const empty = (): Entry => ({ name: '', url: '', email: '', password: '', codes: '', twoFactor: '' });
function favicon(url: string) {
  try { const site = new URL(url); return ['http:', 'https:'].includes(site.protocol) ? `${site.origin}/favicon.ico` : ''; }
  catch { return ''; }
}

export function PasswordManager({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<Entry[]>([]);
  const [draft, setDraft] = useState<Entry | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  async function load() { const data = await workspaceRequest('passwords'); setItems(data.items); }
  useEffect(() => { load().catch(() => setError('Could not load passwords. Check your connection.')).finally(() => setLoading(false)); }, []);
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!draft || busy) return;
    setBusy(true); setError('');
    try { await workspaceRequest('passwords', draft); await load(); setDraft(null); setEditing(false); }
    catch { setError('Could not save changes. Please try again.'); }
    finally { setBusy(false); }
  }
  async function remove(entry: Entry) {
    if (busy || !window.confirm(`Delete ${entry.name}? This cannot be undone.`)) return;
    setBusy(true); setError('');
    try { await workspaceRequest('passwords', { id: entry.id, delete: true }); await load(); setDraft(null); }
    catch { setError('Could not delete entry. Please try again.'); }
    finally { setBusy(false); }
  }
  const input = 'w-full mt-1 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#1a1624] p-3 text-sm';
  return <section role="dialog" aria-modal="true" aria-labelledby="password-manager-title" className="fixed inset-0 z-[70] overflow-auto bg-[#FAF7FC] dark:bg-[#0C0812] text-zinc-900 dark:text-white p-5 sm:p-8">
    <div className="max-w-5xl mx-auto space-y-6">
      <header className="flex items-center gap-4"><button type="button" onClick={draft ? () => { setDraft(null); setEditing(false); } : onClose} aria-label="Back" className="rounded-xl border border-zinc-400 px-4 py-2">←</button><div><h2 id="password-manager-title" className="text-2xl font-bold">Password Manager</h2><p className="text-sm text-zinc-500">Your saved accounts, available when you sign in.</p></div></header>
      {error && <p role="alert" className="text-rose-500">{error}</p>}
      {draft ? <form onSubmit={save} className="space-y-4 max-w-2xl">
        <div className="flex items-center justify-between"><h3 className="text-lg font-bold">{draft.id ? 'Account details' : 'Add account'}</h3>{draft.id && !editing && <button type="button" onClick={() => setEditing(true)} className="underline">Edit</button>}</div>
        {(['name', 'url', 'email', 'password', 'codes', 'twoFactor'] as const).map(key => <label key={key} className="block text-sm font-medium">{{ name: 'Website or service name', url: 'Website URL (optional, for logo)', email: 'Email or username', password: 'Password', codes: 'Recovery codes', twoFactor: '2FA information' }[key]}
          {key === 'codes' || key === 'twoFactor' ? <textarea className={input} rows={3} readOnly={!editing} value={draft[key] || ''} onChange={e => setDraft({ ...draft, [key]: e.target.value })} /> : <input className={input} required={key === 'name'} readOnly={!editing} type={key === 'url' ? 'url' : 'text'} autoComplete="off" value={draft[key] || ''} onChange={e => setDraft({ ...draft, [key]: e.target.value })} />}
        </label>)}
        <div className="flex gap-3">{editing ? <><button disabled={busy} className="rounded-xl bg-[#f4e8be] text-black px-5 py-3 font-bold disabled:opacity-50">Save</button><button type="button" onClick={() => { if (draft.id) { setDraft(items.find(item => item.id === draft.id) || null); setEditing(false); } else setDraft(null); }} className="rounded-xl border border-zinc-400 px-5 py-3">Cancel</button></> : <button type="button" onClick={() => setEditing(true)} className="rounded-xl border border-zinc-400 px-5 py-3">Edit</button>}{draft.id && <button type="button" disabled={busy} onClick={() => remove(draft)} className="rounded-xl border border-rose-500 text-rose-500 px-5 py-3 disabled:opacity-50">Delete</button>}</div>
      </form> : <><button type="button" onClick={() => { setDraft(empty()); setEditing(true); }} className="rounded-xl bg-[#f4e8be] text-black px-5 py-3 font-bold">Add account</button>
        {loading ? <p>Loading accounts…</p> : !items.length ? <p className="text-zinc-500">No saved accounts yet.</p> : <div className="grid gap-3 sm:grid-cols-2">{items.map(item => <button type="button" key={item.id} onClick={() => { setDraft(item); setEditing(false); }} className="rounded-2xl border border-zinc-200 dark:border-white/10 p-4 flex items-center gap-4 text-left hover:bg-zinc-100 dark:hover:bg-white/5">
          <div className="w-10 h-10 rounded-xl bg-zinc-200 dark:bg-white/10 flex items-center justify-center font-bold shrink-0 relative">{item.name.charAt(0).toUpperCase()}{favicon(item.url) && <img src={favicon(item.url)} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none'; }} className="absolute inset-0 w-full h-full rounded-xl bg-white object-contain p-1" />}</div>
          <div className="min-w-0 flex-1"><h3 className="font-bold truncate">{item.name}</h3><p className="text-sm text-zinc-500 truncate">{item.email}</p></div>
        </button>)}</div>}</>}
    </div>
  </section>;
}
