import { MetaAdsSelect } from './MetaAdsSelect';
import { Users, Facebook, Instagram } from 'lucide-react';
import { useEffect, useState } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

type ClientUser = { id: number; name: string; email: string; is_active: boolean; client_name?: string; logo_url?: string; avatar_url?: string };
type Page = { page_id: string; page: string; instagram?: string };
const fieldClass = 'w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-4 py-3 text-sm';

export function MetaAdsClientAssignments() {
  const [users, setUsers] = useState<ClientUser[]>([]);
  const [userId, setUserId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    workspaceRequest('meta-ads/clients').then(data => {
      if (active) setUsers(data.users);
    }).catch(error => { if (active) setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <section className="space-y-4 border-t border-zinc-200 dark:border-white/10 pt-6">
    <div><h4 className="font-semibold">Client Page assignments</h4><p className="mt-1 text-sm text-zinc-500">Choose a client user and the Pages they can view in Live Sponsor.</p></div>
    <div className="space-y-2 text-sm"><span>Client user</span><MetaAdsSelect label={loading ? 'Loading clients…' : 'Select client'} value={userId} disabled={loading} searchable onChange={setUserId} options={users.map(user => ({value: String(user.id), label: user.client_name || user.name, detail: `${user.name} · ${user.email}${!user.is_active ? ' · Inactive' : ''}`, image: user.logo_url || user.avatar_url, icon: <Users size={20}/>}))}/></div>
    {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
    {!loading && !error && !users.length && <p className="text-sm text-zinc-500">No client users found. Create a client account in Users first.</p>}
    {userId && <ClientPages key={userId} userId={userId} />}
  </section>;
}

function ClientPages({userId}: {userId: string}) {
  const [pages, setPages] = useState<Page[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let active = true;
    workspaceRequest(`meta-ads/users/${userId}`).then(data => {
      if (!active) return;
      setPages(data.pages.filter((page: Page) => page.page_id));
      setSelected(data.selected.map(String));
      setLoaded(true);
    }).catch(error => { if (active) setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);
  async function save() {
    setSaving(true); setError(''); setSaved(false);
    try {
      await workspaceRequest(`meta-ads/users/${userId}`, {page_ids: selected});
      setSaved(true);
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not save Page assignments.'); }
    finally { setSaving(false); }
  }
  const shown = pages.filter(page => `${page.page} ${page.instagram || ''}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="space-y-3">
    {loading && <p role="status" className="text-sm text-zinc-500">Loading Pages and saved assignments…</p>}
    {loaded && <>
      <input className={fieldClass} aria-label="Search Pages" placeholder="Search Pages or Instagram accounts" value={query} onChange={event => setQuery(event.target.value)} />
      <fieldset disabled={saving} className="max-h-72 overflow-y-auto space-y-2"><legend className="mb-2 text-sm text-zinc-500">{selected.length} Pages selected</legend>
        {shown.map(page => <label key={page.page_id} className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100/50 dark:bg-white/5 p-3 cursor-pointer hover:border-[var(--workspace-primary,#f4e8be)] transition-colors">
          <input type="checkbox" className="accent-[var(--workspace-primary,#f4e8be)] h-4 w-4" checked={selected.includes(String(page.page_id))} onChange={event => { setSaved(false); setSelected(current => event.target.checked ? [...current, String(page.page_id)] : current.filter(id => id !== String(page.page_id))); }} />
          <Facebook size={20} className="shrink-0 text-[var(--workspace-primary,#b99a54)]"/><span className="text-sm"><span className="block font-medium">{page.page || page.instagram}</span>{page.instagram && <span className="text-xs text-zinc-500 flex items-center gap-1"><Instagram size={12}/>{page.instagram}</span>}</span>
        </label>)}
        {!shown.length && <p className="text-sm text-zinc-500">No Pages found.</p>}
      </fieldset>
      {selected.length === 0 && <p className="text-sm text-zinc-500">This user will have no campaign access until a Page is assigned.</p>}
      <button type="button" disabled={saving} onClick={save} className="rounded-xl bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 px-5 py-3 text-sm font-semibold disabled:opacity-50">{saving ? 'Saving…' : 'Save Page assignments'}</button>
    </>}
    {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
    {saved && <p role="status" className="text-sm text-emerald-500">Page assignments saved.</p>}
  </div>;
}
