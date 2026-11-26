

import { useState, useEffect } from 'react';
import {
  Users,
  ShieldCheck,
  Clock,
  Ban,
  CheckCircle,
  Edit,
  Trash2,
  Plus,
  RefreshCw,
  X,
  Sparkles,
  Layers,
  Terminal,
  Loader2,
} from 'lucide-react';

interface ModelGrantItem {
  id: string;
  modelId: string;
  displayName: string;
}

interface UserItem {
  id: string;
  email: string;
  displayName: string;
  role: 'SUPER_ADMIN' | 'STAFF';
  status: 'PENDING' | 'APPROVED' | 'SUSPENDED';
  createdAt: string;
  modelGrants: ModelGrantItem[];
  _count: {
    conversations: number;
    memoryFiles: number;
    usageEvents: number;
  };
}

interface GlobalModelItem {
  id: string;
  name?: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [globalModels, setGlobalModels] = useState<GlobalModelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [grantModalOpen, setGrantModalOpen] = useState(false);

  const [editGrants, setEditGrants] = useState<{ modelId: string; displayName: string }[]>([]);
  const [editStatus, setEditStatus] = useState<'PENDING' | 'APPROVED' | 'SUSPENDED'>('APPROVED');
  const [editRole, setEditRole] = useState<'SUPER_ADMIN' | 'STAFF'>('STAFF');
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const [usersRes, modelsRes] = await Promise.all([
        fetch('/api/admin/users'),
        fetch('/api/admin/models').catch(() => null),
      ]);

      if (!usersRes.ok) throw new Error('Unable to load users. Try Refresh.');
      setError('');
      if (usersRes.ok) {
        const data = await usersRes.json();
        setUsers(data.users || []);
      }
      if (modelsRes?.ok) {
        const data = await modelsRes.json();
        setGlobalModels(data.models || []);
      } else {
        setError('Users loaded, but the model list is unavailable. Try Refresh before editing model access.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const openApproveOrEdit = (user: UserItem) => {
    setSelectedUser(user);
    setEditStatus(user.status === 'PENDING' ? 'APPROVED' : user.status);
    setEditRole(user.role);

    if (user.modelGrants && user.modelGrants.length > 0) {
      setEditGrants(user.modelGrants.map((g) => ({ modelId: g.modelId, displayName: g.displayName })));
    } else {
      const defaultModel = globalModels[0]?.id || 'gpt-4o-mini';
      setEditGrants([{ modelId: defaultModel, displayName: 'Default Assistant' }]);
    }

    setGrantModalOpen(true);
  };

  const handleAddGrantRow = () => {
    const defaultModel = globalModels[0]?.id || 'gpt-4o-mini';
    setEditGrants([...editGrants, { modelId: defaultModel, displayName: 'Custom Model' }]);
  };

  const handleRemoveGrantRow = (idx: number) => {
    setEditGrants(editGrants.filter((_, i) => i !== idx));
  };

  const handleSaveGrantsAndStatus = async () => {
    if (!selectedUser) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedUser.id,
          role: editRole,
          status: editStatus,
          grants: editGrants,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save user updates');
      }

      setGrantModalOpen(false);
      await fetchUsers();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (user: UserItem, newStatus: 'APPROVED' | 'SUSPENDED') => {
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          status: newStatus,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Unable to change status.');
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change status.');
    }
  };

  const pendingCount = users.filter((u) => u.status === 'PENDING').length;
  const filtered = users.filter(user => `${user.displayName} ${user.email}`.toLowerCase().includes(search.toLowerCase()) && (statusFilter === 'ALL' || user.status === statusFilter) && (roleFilter === 'ALL' || user.role === roleFilter));
  const selectedVisible = filtered.filter(user => selectedIds.includes(user.id)).length;
  const bulkUpdate = async (change: { status?: 'APPROVED' | 'SUSPENDED'; role?: 'STAFF' | 'SUPER_ADMIN' }) => {
    if (!selectedIds.length || !window.confirm(`Update ${selectedIds.length} selected users? Your own account will be skipped.`)) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const res = await fetch('/api/admin/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userIds: selectedIds, ...change }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Unable to update users.');
      setSelectedIds([]); setNotice(`Updated ${data.count} user(s).`); await fetchUsers();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update users.'); } finally { setSaving(false); }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#080808)] font-sans">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[var(--ui-color-26d35c171f,#121212)] px-4 py-4">
        <div><h3 className="text-base font-bold text-white" data-ui-copy="copy-9ecd74b20a76">Users & access</h3><p className="mt-1 text-xs text-zinc-400">{users.length}<span data-ui-copy="copy-4b1d463eb639">users · </span>{pendingCount}<span data-ui-copy="copy-56d75673f6f6">awaiting approval</span></p></div>
        <button type="button" onClick={fetchUsers} disabled={loading} className="flex items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-sm text-zinc-200 hover:bg-white/5"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}/><span data-ui-copy="copy-ca708e671104">Refresh</span></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="ai-user-filters mb-4 flex flex-wrap gap-2">
          <input aria-label="Search users" placeholder="Search users" value={search} onChange={e => setSearch(e.target.value)} className="min-w-40 flex-1 rounded-xl border border-white/10 bg-[var(--ui-color-51bf92e542,#1a1a1a)] px-3 py-2 text-sm text-white placeholder:text-zinc-500" data-ui-placeholder="copy-9111b87f95fb" data-ui-aria-label="copy-ddb0488db28e"/>
          <select aria-label="Filter users by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="max-w-full rounded-xl border border-white/10 bg-[var(--ui-color-51bf92e542,#1a1a1a)] px-3 py-2 text-sm text-white" data-ui-aria-label="copy-503c47b1efb1"><option value="ALL" data-ui-copy="copy-b6d7193cf541">All statuses</option><option value="PENDING" data-ui-copy="copy-42a0f4112c02">Pending</option><option value="APPROVED" data-ui-copy="copy-c7ea45d4ed52">Approved</option><option value="SUSPENDED" data-ui-copy="copy-87b9ffabc55c">Suspended</option></select>
          <select aria-label="Filter users by role" value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="max-w-full rounded-xl border border-white/10 bg-[var(--ui-color-51bf92e542,#1a1a1a)] px-3 py-2 text-sm text-white" data-ui-aria-label="copy-1312b19b6b12"><option value="ALL" data-ui-copy="copy-2bb401ff4b9f">All roles</option><option value="SUPER_ADMIN" data-ui-copy="copy-07debb990dec">Super admin</option><option value="STAFF" data-ui-copy="copy-445a07e2a40a">Staff</option></select>
        </div>
        {error && <p role="alert" className="mb-3 text-sm text-rose-300">{error}</p>}{notice && <p role="status" className="mb-3 text-sm text-emerald-300">{notice}</p>}
        <div className="mb-3 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={filtered.length > 0 && selectedVisible === filtered.length} onChange={e => setSelectedIds(current => e.target.checked ? Array.from(new Set([...current, ...filtered.map(user => user.id)])) : current.filter(id => !filtered.some(user => user.id === id)))} /><span data-ui-copy="copy-bdab8b07bca7">Select visible (</span>{filtered.length})</label><span className="text-xs text-zinc-500">{selectedIds.length}<span data-ui-copy="copy-9f1b7c0d82ff">selected</span></span>{selectedIds.length > 0 && <div className="flex flex-wrap gap-2"><button disabled={saving} onClick={() => bulkUpdate({status:'APPROVED'})} className="rounded-lg border border-emerald-500/30 px-2 py-1 text-xs text-emerald-300" data-ui-copy="copy-6ffe924f4316">Approve</button><button disabled={saving} onClick={() => bulkUpdate({status:'SUSPENDED'})} className="rounded-lg border border-rose-500/30 px-2 py-1 text-xs text-rose-300" data-ui-copy="copy-e3fb7ddc4eaf">Suspend</button><button disabled={saving} onClick={() => bulkUpdate({role:'STAFF'})} className="rounded-lg border border-white/15 px-2 py-1 text-xs text-zinc-200" data-ui-copy="copy-fd97d0843f12">Make staff</button><button disabled={saving} onClick={() => bulkUpdate({role:'SUPER_ADMIN'})} className="rounded-lg border border-white/15 px-2 py-1 text-xs text-zinc-200" data-ui-copy="copy-061d67a8dd3d">Make admin</button><button onClick={() => setSelectedIds([])} className="px-2 py-1 text-xs text-zinc-400" data-ui-copy="copy-cdb83379d90f">Clear</button></div>}</div>
        <div className="space-y-2">{filtered.map(u => <article key={u.id} className="ai-user-card flex flex-wrap items-start gap-3 rounded-2xl border border-white/10 bg-[var(--ui-color-2c9cc2e2a2,#181818)] p-4">
          <input aria-label={`Select ${u.displayName}`} type="checkbox" checked={selectedIds.includes(u.id)} onChange={e => setSelectedIds(current => e.target.checked ? [...current, u.id] : current.filter(id => id !== u.id))} className="mt-1"/>
          <div className="min-w-0 flex-1 basis-44"><h4 className="break-words text-sm font-semibold text-white">{u.displayName}</h4><p className="break-all text-xs text-zinc-400">{u.email}</p><div className="mt-2 flex flex-wrap gap-2"><span className="rounded-md bg-white/5 px-2 py-1 text-[11px] text-zinc-300">{u.role === 'SUPER_ADMIN' ? <span data-ui-copy="copy-76913258c475">{"Super admin"}</span> : <span data-ui-copy="copy-5ab21cdf795c">{"Staff"}</span>}</span><span className={`rounded-md px-2 py-1 text-[11px] ${u.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-300' : u.status === 'PENDING' ? 'bg-amber-500/10 text-amber-300' : 'bg-rose-500/10 text-rose-300'}`}>{u.status}</span></div></div>
          <div className="min-w-0 flex-1 basis-40 text-xs text-zinc-400"><p>{u.role === 'SUPER_ADMIN' ? <span data-ui-copy="copy-ca8698e69f0f">{"All models accessible"}</span> : `${u.modelGrants.length} model grants`}</p><p className="mt-1">{u._count.conversations}<span data-ui-copy="copy-dc29daadfb48">chats · </span>{u._count.memoryFiles}<span data-ui-copy="copy-6322e9fa1eb6">memory files</span></p></div>
          <div className="flex flex-wrap gap-2"><button disabled={!globalModels.length} onClick={() => openApproveOrEdit(u)} className="rounded-xl bg-[var(--workspace-primary,#f4e8be)] px-3 py-2 text-xs font-semibold text-zinc-950">{u.status === 'PENDING' ? <span data-ui-copy="copy-32075b9262cc">{"Review"}</span> : <span data-ui-copy="copy-93b430ca7839">{"Edit access"}</span>}</button>{u.role !== 'SUPER_ADMIN' && <button onClick={() => handleQuickStatus(u, u.status === 'SUSPENDED' ? 'APPROVED' : 'SUSPENDED')} className="rounded-xl border border-white/15 px-3 py-2 text-xs text-zinc-300">{u.status === 'SUSPENDED' ? <span data-ui-copy="copy-a165129cda02">{"Unsuspend"}</span> : <span data-ui-copy="copy-3ee2eb3ad046">{"Suspend"}</span>}</button>}</div>
        </article>)}{!filtered.length && !loading && !error && <p className="py-8 text-center text-sm text-zinc-500" data-ui-copy="copy-cabaf163520d">No users match these filters.</p>}</div>
      </div>

      {/* Grant & Role Configuration Modal */}
      {grantModalOpen && selectedUser && (
        <div className="fixed inset-0 bg-black/80 z-[1100] flex items-center justify-center p-4">
          <div className="max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-2xl bg-[var(--ui-color-2c9cc2e2a2,#181818)] border border-white/20 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-xs text-[var(--workspace-primary,#f4e8be)] font-bold uppercase" data-ui-copy="copy-0a905c03e391">
                  // GOVERNANCE CONFIGURATION
                </div>
                <div className="text-sm font-bold text-white font-sans">
                  {selectedUser.displayName} ({selectedUser.email})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGrantModalOpen(false)}
                className="p-1 border border-white/10 hover:border-white/30 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Role & Status */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-bold mb-1" data-ui-copy="copy-10b50a76ef70">
                  ROLE
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as any)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#080808)] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="STAFF" data-ui-copy="copy-79d762de8bce">STAFF</option>
                  <option value="SUPER_ADMIN" data-ui-copy="copy-303861963349">SUPER_ADMIN</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-bold mb-1" data-ui-copy="copy-865498eb3845">
                  STATUS
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#080808)] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="APPROVED" data-ui-copy="copy-5c059526942b">APPROVED</option>
                  <option value="PENDING" data-ui-copy="copy-7dab9ecb2ff0">PENDING</option>
                  <option value="SUSPENDED" data-ui-copy="copy-6cc6ded4afe2">SUSPENDED</option>
                </select>
              </div>
            </div>

            {/* Model Grants Section */}
            {editRole === 'STAFF' && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-zinc-400" data-ui-copy="copy-f07c1fe3aaf9">
                    MODEL ACCESS &amp; CUSTOM ALIASES
                  </span>
                  <button
                    type="button"
                    onClick={handleAddGrantRow}
                    className="px-2 py-0.5 bg-white/5 border border-white/15 hover:border-white/30 text-[10px] text-white flex items-center gap-1 uppercase"
                  >
                    <Plus className="w-3 h-3" /><span data-ui-copy="copy-5a75ff059be2">ADD MODEL
                  </span></button>
                </div>

                <div className="max-h-48 overflow-y-auto space-y-2">
                  {editGrants.map((grant, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2 bg-[var(--ui-color-5053fddbe1,#080808)] border border-white/10">
                      <select
                        value={grant.modelId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditGrants(editGrants.map((g, i) => (i === idx ? { ...g, modelId: val } : g)));
                        }}
                        className="min-w-0 flex-1 p-1 bg-transparent border border-white/10 text-xs text-white focus:outline-none"
                      >
                        {globalModels.map((m) => (
                          <option key={m.id} value={m.id} className="bg-[var(--ui-color-ff7179d5c2,#101010)]">
                            {m.name || m.id} ({m.id})
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        placeholder="Alias (e.g. Fast Writer)"
                        value={grant.displayName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditGrants(editGrants.map((g, i) => (i === idx ? { ...g, displayName: val } : g)));
                        }}
                        className="min-w-0 flex-1 p-1 bg-transparent border border-white/10 text-xs text-white focus:outline-none" data-ui-placeholder="copy-d5593f7ee79b"
                      />

                      <button
                        type="button"
                        onClick={() => handleRemoveGrantRow(idx)}
                        className="p-1 text-zinc-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setGrantModalOpen(false)}
                className="px-3 py-1.5 border border-white/10 hover:border-white/30 text-xs text-zinc-400 hover:text-white uppercase"
               data-ui-copy="copy-291fd3b431bf">
                CANCEL
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveGrantsAndStatus}
                className="px-4 py-1.5 ai-accent-control border border-amber-300 text-xs font-bold text-white uppercase disabled:opacity-50"
              >
                {saving ? <span data-ui-copy="copy-720c0a2e97fd">{"SAVING..."}</span> : <span data-ui-copy="copy-92a081c8bfa7">{"SAVE GOVERNANCE"}</span>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
