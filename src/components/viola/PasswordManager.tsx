import { confirmDelete } from '../../lib/confirmDelete';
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
    if (busy || !await confirmDelete(`Delete ${entry.name}? This cannot be undone.`)) return;
    setBusy(true); setError('');
    try { await workspaceRequest('passwords', { id: entry.id, delete: true }); await load(); setDraft(null); }
    catch { setError('Could not delete entry. Please try again.'); }
    finally { setBusy(false); }
  }
  const input = 'w-full mt-1 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] p-3 text-sm';
  return <section role="dialog" aria-modal="true" aria-labelledby="password-manager-title" className="workspace-password-manager fixed inset-0 z-[70] overflow-auto bg-[var(--ui-color-9a527891ad,#fafafa)] dark:bg-[var(--ui-color-3666b5f0c6,#0d0d0d)] text-zinc-900 dark:text-white p-5 sm:p-8">
    <div className="max-w-5xl mx-auto space-y-6">
      <header className="flex items-center gap-4"><button type="button" onClick={draft ? () => { setDraft(null); setEditing(false); } : onClose} aria-label="Back" className="rounded-xl border border-zinc-400 px-4 py-2" data-ui-copy="copy-91e7772b56c4" data-ui-aria-label="copy-9e38cd4fab62">←</button><div><h2 id="password-manager-title" className="text-2xl font-bold" data-ui-copy="copy-ebefa33a56ed">Password Manager</h2><p className="text-sm text-zinc-500" data-ui-copy="copy-420c16f24376">Your saved accounts, available when you sign in.</p></div></header>
      {error && <p role="alert" className="text-rose-500">{error}</p>}
      {draft ? <form onSubmit={save} className="space-y-4 max-w-2xl">
        <div className="flex items-center justify-between"><h3 className="text-lg font-bold">{draft.id ? <span data-ui-copy="copy-34c031638d70">{"Account details"}</span> : <span data-ui-copy="copy-3c0edf55d47c">{"Add account"}</span>}</h3>{draft.id && !editing && <button type="button" onClick={() => setEditing(true)} className="underline" data-ui-copy="copy-f852e94b903a">Edit</button>}</div>
        {(['name', 'url', 'email', 'password', 'codes', 'twoFactor'] as const).map(key => <label key={key} className="block text-sm font-medium">{{ name: 'Website or service name', url: 'Website URL (optional, for logo)', email: 'Email or username', password: 'Password', codes: 'Recovery codes', twoFactor: '2FA information' }[key]}
          {key === 'codes' || key === 'twoFactor' ? <textarea className={input} rows={3} readOnly={!editing} value={draft[key] || ''} onChange={e => setDraft({ ...draft, [key]: e.target.value })} /> : <input className={input} required={key === 'name'} readOnly={!editing} type={key === 'url' ? 'url' : 'text'} autoComplete="off" value={draft[key] || ''} onChange={e => setDraft({ ...draft, [key]: e.target.value })} />}
        </label>)}
        <div className="flex gap-3">{editing ? <><button disabled={busy} className="rounded-xl bg-[var(--workspace-primary,#f4e8be)] text-black px-5 py-3 font-bold disabled:opacity-50" data-ui-copy="copy-feb8d687e0a7">Save</button><button type="button" onClick={() => { if (draft.id) { setDraft(items.find(item => item.id === draft.id) || null); setEditing(false); } else setDraft(null); }} className="rounded-xl border border-zinc-400 px-5 py-3" data-ui-copy="copy-851048de18a7">Cancel</button></> : <button type="button" onClick={() => setEditing(true)} className="rounded-xl border border-zinc-400 px-5 py-3" data-ui-copy="copy-f852e94b903a">Edit</button>}{draft.id && <button type="button" disabled={busy} onClick={() => remove(draft)} className="rounded-xl border border-rose-500 text-rose-500 px-5 py-3 disabled:opacity-50" data-ui-copy="copy-fecc726b55f9">Delete</button>}</div>
      </form> : <><button type="button" onClick={() => { setDraft(empty()); setEditing(true); }} className="rounded-xl bg-[var(--workspace-primary,#f4e8be)] text-black px-5 py-3 font-bold" data-ui-copy="copy-a2c26871a7e7">Add account</button>
        {loading ? <p data-ui-copy="copy-1735d30910d7">Loading accounts…</p> : !items.length ? <p className="text-zinc-500" data-ui-copy="copy-929616687c13">No saved accounts yet.</p> : <div className="grid gap-3 sm:grid-cols-2">{items.map(item => <button type="button" key={item.id} onClick={() => { setDraft(item); setEditing(false); }} className="rounded-2xl border border-zinc-200 dark:border-white/10 p-4 flex items-center gap-4 text-left hover:bg-zinc-100 dark:hover:bg-white/5">
          <div className="w-10 h-10 rounded-xl bg-zinc-200 dark:bg-white/10 flex items-center justify-center font-bold shrink-0 relative">{item.name.charAt(0).toUpperCase()}{favicon(item.url) && <img src={favicon(item.url)} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none'; }} className="absolute inset-0 w-full h-full rounded-xl bg-white object-contain p-1" />}</div>
          <div className="min-w-0 flex-1"><h3 className="font-bold truncate">{item.name}</h3><p className="text-sm text-zinc-500 truncate">{item.email}</p></div>
        </button>)}</div>}</>}
    </div>
  </section>;
}
