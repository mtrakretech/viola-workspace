import { GlassButton } from "../ui/glass-button";
import { SatisfyingDeleteModal } from '../common/SatisfyingDeleteModal';
import React, { useEffect, useState } from 'react';
import { ChevronRight, Eye, EyeOff, KeyRound, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

import { BackIcon } from '../common/BackIcon';
type Entry = { id?: number; name: string; url: string; email: string; password: string; codes: string; twoFactor: string; createdBy?: string; createdByAvatar?: string | null };
function ServiceLogo({ entry }: { entry: Entry }) {
  const [failedUrl, setFailedUrl] = useState('');
  let icon = '';
  try {
    const website = new URL(entry.url);
    if (['https:', 'http:'].includes(website.protocol)) icon = `${website.origin}/favicon.ico`;
  } catch { /* Keep the service initial when no valid website is saved. */ }
  return <span className="vault-avatar" aria-hidden="true">{icon && failedUrl !== icon ? <img src={icon} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(icon)} /> : entry.name.charAt(0).toUpperCase()}</span>;
}

function CreatorBadge({ entry }: { entry: Entry }) {
  const [failed, setFailed] = useState(false);
  if (!entry.createdBy) return null;
  const initials = entry.createdBy.trim().split(/\s+/).map(word => word.charAt(0)).slice(0, 2).join('').toUpperCase();
  return <span className="vault-creator"><span className="vault-creator-avatar" aria-hidden="true">{entry.createdByAvatar && !failed ? <img src={entry.createdByAvatar} alt="" loading="lazy" onError={() => setFailed(true)} /> : initials}</span><span>Added by {entry.createdBy}</span></span>;
}

const empty = (): Entry => ({ name: '', url: '', email: '', password: '', codes: '', twoFactor: '' });

export function PasswordManager({ onClose, readOnly = false }: { onClose: () => void; readOnly?: boolean }) {
  const [copyNotice, setCopyNotice] = useState('');
  const [items, setItems] = useState<Entry[]>([]);
  const [draft, setDraft] = useState<Entry | null>(null);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const backToAccounts = () => { setCopyNotice(''); setDraft(null); setEditing(false); setShowPassword(false); setError(''); };
  async function load() { const data = await workspaceRequest('passwords'); setItems(data.items); }
  useEffect(() => {
    const refresh = () => { void load().catch(() => setError('Could not load passwords. Check your connection.')).finally(() => setLoading(false)); };
    refresh(); window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!draft || busy || readOnly) return;
    setBusy(true); setError('');
    try {
      await workspaceRequest('passwords', draft);
      backToAccounts();
      try { await load(); } catch { setError('Could not load passwords. Check your connection.'); }
    }
    catch { setError('Could not save changes. Please try again.'); }
    finally { setBusy(false); }
  }
  async function remove(entry: Entry) {
    if (busy || readOnly) return;
    setBusy(true); setError('');
    try {
      await workspaceRequest('passwords', { id: entry.id, delete: true });
      setItems(current => current.filter(item => item.id !== entry.id));
      backToAccounts();
    }
    catch { throw new Error('Could not delete entry. Please try again.'); }
    finally { setBusy(false); }
  }
  const field = (key: 'name' | 'url' | 'email' | 'password' | 'codes' | 'twoFactor', label: string) => draft && <label className="vault-field">
    <span>{label}</span>
    {key === 'codes' || key === 'twoFactor' ? <textarea rows={2} readOnly={!editing || busy} value={draft[key] || ''} onChange={event => setDraft({ ...draft, [key]: event.target.value })} /> :
      <span className="vault-input-wrap"><input required={key === 'name'} readOnly={!editing || busy} type={key === 'url' ? 'url' : key === 'password' && !showPassword ? 'password' : 'text'} autoComplete={key === 'password' ? 'new-password' : 'off'} value={draft[key] || ''} onChange={event => setDraft({ ...draft, [key]: event.target.value })} />
      {key === 'password' && <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>}</span>}
  </label>;
  return <section role="dialog" aria-modal="true" aria-labelledby="password-manager-title" className="workspace-password-manager absolute inset-0 z-10 overflow-auto">
    <div className="vault-shell">
      <header className="vault-header">
        <button type="button" className="vault-back" data-workspace-back aria-label={draft ? 'Back to accounts' : 'Back to workspace'} disabled={busy} onClick={draft ? backToAccounts : onClose}><BackIcon size={18} /></button>
        <div><h2 id="password-manager-title" data-ui-copy="copy-ebefa33a56ed">Password Manager</h2><p>{draft ? 'Saved account' : 'Shared team accounts'}</p></div>
        {!draft && !readOnly && <button type="button" className="vault-primary" onClick={() => { setError(''); setDraft(empty()); setEditing(true); }}><Plus size={17} /> Add account</button>}
      </header>
      {error && <p role="alert" className="vault-error">{error}</p>}
      {draft ? <form onSubmit={save} className="vault-editor glass-surface">
        <header><span className="vault-avatar"><KeyRound size={19} /></span><h3>{draft.id ? draft.name : 'Add account'}</h3>
          {draft.id && !editing && !readOnly && <div className="vault-header-actions"><button type="button" disabled={busy} className="vault-secondary vault-icon-action" aria-label="Edit account" title="Edit account" onClick={() => setEditing(true)}><Pencil size={17} /></button><button type="button" disabled={busy} className="vault-danger vault-icon-action" aria-label="Delete account" title="Delete account" onClick={() => setDeleteTarget(draft)}><Trash2 size={17} /></button></div>}
        </header>
        <div className="vault-fields">
          <CreatorBadge entry={draft} />{field('name', 'Service name')}{field('url', 'Website URL')}{field('email', 'Email or username')}{field('password', 'Password')}
        </div>
        <details className="vault-recovery"><summary><ShieldCheck size={16} /> Recovery and two factor details</summary><div className="vault-fields">{field('codes', 'Recovery codes')}{field('twoFactor', '2FA information')}</div></details>
        {!editing && <div className="vault-actions">{(['url', 'email', 'password', 'codes', 'twoFactor'] as const).filter(key => draft[key]).map(key => <button key={key} type="button" className="vault-secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(draft[key]); setCopyNotice('Copied to clipboard.'); }
          catch { setCopyNotice('Copy unavailable. Select the field to copy manually.'); }
        }}>Copy {{url:'website', email:'username', password:'password', codes:'recovery codes', twoFactor:'2FA information'}[key]}</button>)}</div>}
        {copyNotice && <p role="status">{copyNotice}</p>}
        {editing ? <div className="vault-actions">
          <button type="button" disabled={busy} className="vault-secondary" onClick={() => { if (draft.id) { setDraft(items.find(item => item.id === draft.id) || null); setEditing(false); setShowPassword(false); } else backToAccounts(); }} data-ui-copy="copy-851048de18a7">Cancel</button>
          <GlassButton type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save account'}</GlassButton>
        </div> : null}
      </form> : loading ? <p role="status" className="vault-empty" data-ui-copy="copy-1735d30910d7">Loading accounts…</p> : !items.length ? <div className="vault-empty"><KeyRound size={22} /><p data-ui-copy="copy-929616687c13">No saved accounts yet.</p></div> : <div className="vault-list">
        {items.map(item => <button type="button" key={item.id} className="vault-account" onClick={() => { setError(''); setDraft(item); setEditing(false); setShowPassword(false); }}>
          <ServiceLogo entry={item} /><span className="vault-account-copy"><strong>{item.name}</strong>{item.email && <small>{item.email}</small>}<CreatorBadge entry={item} /></span><ChevronRight size={16} />
        </button>)}
      </div>}
    </div>
    <SatisfyingDeleteModal isOpen={Boolean(deleteTarget)} title="Delete account?" itemName={deleteTarget?.name} description="This saved account will be permanently deleted. This cannot be undone." onClose={() => setDeleteTarget(null)} onConfirmDelete={async () => { if (deleteTarget) await remove(deleteTarget); }} />
  </section>;
}
