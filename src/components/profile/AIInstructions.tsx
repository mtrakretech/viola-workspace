import { ChevronDown, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

type Person = { id: string; displayName: string; email: string };
export function AIInstructions() {
  const [opened, setOpened] = useState(false);
  const [users, setUsers] = useState<Person[]>([]);
  const [userId, setUserId] = useState('');
  const [behavior, setBehavior] = useState('');
  const [custom, setCustom] = useState('');
  const [status, setStatus] = useState('');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!opened) return;
    let active = true;
    setReady(false);
    setStatus('Loading…');
    workspaceRequest('ai-instructions' + (userId ? '?userId=' + encodeURIComponent(userId) : '')).then(data => {
      if (!active) return;
      setUsers(data.users || []); setBehavior(data.instructions?.behavior || ''); setCustom(data.instructions?.custom || ''); setStatus(''); setReady(true);
    }).catch(error => { if (active) setStatus(error.message); });
    return () => { active = false; };
  }, [opened, userId]);
  async function save() {
    if (!ready || saving) return;
    setSaving(true);
    setStatus('Saving…');
    try {
      await workspaceRequest('ai-instructions', { userId, behavior, custom });
      setStatus('Saved');
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Could not save instructions.'); } finally { setSaving(false); }
  }
  return <details className="profile-disclosure" onToggle={event => { if (event.currentTarget.open) setOpened(true); }}>
    <summary className="profile-action"><span className="profile-action-icon"><Sparkles size={18} /></span><span className="profile-action-copy"><strong>Viola AI instructions</strong><small>Set preferences for future chats.</small></span><ChevronDown size={16} className="profile-disclosure-chevron" aria-hidden="true" /></summary>
    <div className="profile-instructions">
    {users.length > 0 && <label className="block text-sm text-zinc-300">User<select disabled={saving} value={userId} onChange={event => setUserId(event.target.value)} className="mt-1 block w-full rounded-xl bg-zinc-800 p-3"><option value="">My profile</option>{users.map(user => <option key={user.id} value={user.id}>{user.displayName} · {user.email}</option>)}</select></label>}
    <div className="profile-instructions-fields"><label className="block text-sm text-zinc-300">Output behavior<textarea value={behavior} disabled={!ready || saving} maxLength={6000} onChange={event => setBehavior(event.target.value)} rows={4} placeholder="For example: be concise and use bullet points." className="mt-1 block w-full rounded-xl bg-zinc-800 p-3 text-white" /></label>
    <label className="block text-sm text-zinc-300">Custom instructions<textarea value={custom} disabled={!ready || saving} maxLength={6000} onChange={event => setCustom(event.target.value)} rows={4} placeholder="What should Viola AI know about this user?" className="mt-1 block w-full rounded-xl bg-zinc-800 p-3 text-white" /></label></div>
    <div className="flex items-center gap-3"><button type="button" disabled={!ready || saving} onClick={save} className="rounded-full bg-[#f4e8be] px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-40">Save instructions</button><span role="status" className="text-xs text-zinc-400">{status}</span></div>
    </div>
  </details>;
}
