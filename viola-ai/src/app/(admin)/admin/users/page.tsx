'use client';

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

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const [usersRes, modelsRes] = await Promise.all([
        fetch('/api/admin/users'),
        fetch('/api/admin/models'),
      ]);

      if (usersRes.ok) {
        const data = await usersRes.json();
        setUsers(data.users || []);
      }
      if (modelsRes.ok) {
        const data = await modelsRes.json();
        setGlobalModels(data.models || []);
      }
    } catch (err) {
      console.error('Error fetching admin users:', err);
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
      if (res.ok) {
        await fetchUsers();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const pendingCount = users.filter((u) => u.status === 'PENDING').length;
  const bulkStatus = async (status: 'APPROVED' | 'SUSPENDED') => {
    if (!selectedIds.length) return;
    const res = await fetch('/api/admin/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userIds: selectedIds, status }) });
    if (res.ok) { setSelectedIds([]); fetchUsers(); }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)] font-mono">
      {/* Header */}
      <header className="h-12 border-b border-white/10 px-4 flex items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-viola-400" />
          <span className="font-bold text-xs text-white uppercase tracking-wider">
            USERS &amp; MODEL GOVERNANCE
          </span>
          <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 border border-white/10 bg-white/5">
            {users.length} USERS
          </span>
          {pendingCount > 0 && (
            <span className="text-[10px] text-amber-300 px-1.5 py-0.5 border border-amber-500/40 bg-amber-950/50">
              {pendingCount} PENDING APPROVAL
            </span>
          )}
        </div>

        <div className="flex gap-2">
        {selectedIds.length > 0 && <><button type="button" onClick={() => bulkStatus('APPROVED')} className="px-2.5 py-1 border border-emerald-500/40 text-emerald-300 text-xs">APPROVE {selectedIds.length}</button><button type="button" onClick={() => bulkStatus('SUSPENDED')} className="px-2.5 py-1 border border-red-500/40 text-red-300 text-xs">SUSPEND {selectedIds.length}</button></>}
        <button
          type="button"
          onClick={fetchUsers}
          className="px-2.5 py-1 border border-white/15 hover:border-white/30 text-white text-xs uppercase flex items-center gap-1.5 transition"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          <span>REFRESH</span>
        </button></div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
        {/* User Spreadsheet Table */}
        <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-[var(--ui-color-ff7179d5c2,#0c0b14)] text-[10px] text-muted-foreground uppercase tracking-wider">
                <th className="p-2.5 border-r border-white/10 font-bold"><input type="checkbox" checked={users.length > 0 && selectedIds.length === users.length} onChange={(e) => setSelectedIds(e.target.checked ? users.map((u) => u.id) : [])} /></th><th className="p-2.5 border-r border-white/10 font-bold">USER</th>
                <th className="p-2.5 border-r border-white/10 font-bold">ROLE</th>
                <th className="p-2.5 border-r border-white/10 font-bold">STATUS</th>
                <th className="p-2.5 border-r border-white/10 font-bold">MODEL GRANTS &amp; ALIASES</th>
                <th className="p-2.5 border-r border-white/10 font-bold">METRICS</th>
                <th className="p-2.5 text-right font-bold">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono text-[11px]">
              {users.map((u) => {
                const isSuper = u.role === 'SUPER_ADMIN';
                const isPending = u.status === 'PENDING';
                const isSuspended = u.status === 'SUSPENDED';

                return (
                  <tr key={u.id} className="hover:bg-white/[0.02] transition">
                    <td className="p-2.5 border-r border-white/10"><input type="checkbox" checked={selectedIds.includes(u.id)} onChange={(e) => setSelectedIds(e.target.checked ? [...selectedIds, u.id] : selectedIds.filter((id) => id !== u.id))} /></td><td className="p-2.5 border-r border-white/10">
                      <div className="font-bold text-white">{u.displayName}</div>
                      <div className="text-[10px] text-muted-foreground">{u.email}</div>
                    </td>

                    <td className="p-2.5 border-r border-white/10">
                      <span className={`px-1.5 py-0.5 text-[10px] border ${
                        isSuper ? 'bg-viola-950/60 border-viola-500/40 text-viola-300' : 'bg-white/5 border-white/10 text-muted-foreground'
                      }`}>
                        {u.role}
                      </span>
                    </td>

                    <td className="p-2.5 border-r border-white/10">
                      {isPending ? (
                        <span className="px-1.5 py-0.5 bg-amber-950/60 border border-amber-500/40 text-amber-300 text-[10px]">
                          PENDING
                        </span>
                      ) : isSuspended ? (
                        <span className="px-1.5 py-0.5 bg-red-950/60 border border-red-500/40 text-red-300 text-[10px]">
                          SUSPENDED
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[10px]">
                          APPROVED
                        </span>
                      )}
                    </td>

                    <td className="p-2.5 border-r border-white/10">
                      {isSuper ? (
                        <span className="text-viola-300 text-[10px]">[GLOBAL ALL MODELS ACCESSIBLE]</span>
                      ) : u.modelGrants.length === 0 ? (
                        <span className="text-amber-400/80 text-[10px]">[NO GRANTS CONFIGURED]</span>
                      ) : (
                          <div className="flex flex-wrap gap-1">
                           {u.modelGrants.slice(0, 3).map((g) => (
                            <span
                              key={g.id}
                              className="px-1.5 py-0.5 bg-[var(--ui-color-4da4a75476,#12101e)] border border-white/10 text-[10px] text-white"
                            >
                              {g.displayName} <span className="text-muted-foreground">({g.modelId})</span>
                            </span>
                           ))}
                           {u.modelGrants.length > 3 && <span className="px-1.5 py-0.5 border border-white/10 text-[10px] text-viola-300">+{u.modelGrants.length - 3} MORE</span>}
                        </div>
                      )}
                    </td>

                    <td className="p-2.5 border-r border-white/10 text-[10px] text-muted-foreground">
                      <div>{u._count.conversations} chats · {u._count.memoryFiles} mem files</div>
                    </td>

                    <td className="p-2.5 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => openApproveOrEdit(u)}
                        className="px-2 py-0.5 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-white text-[10px] font-bold uppercase transition"
                      >
                        {isPending ? 'APPROVE & GRANT' : 'EDIT GRANTS'}
                      </button>

                      {!isSuper && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(u, isSuspended ? 'APPROVED' : 'SUSPENDED')}
                          className={`px-2 py-0.5 border text-[10px] font-bold uppercase transition ${
                            isSuspended
                              ? 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40'
                              : 'border-red-500/40 text-red-300 hover:bg-red-950/40'
                          }`}
                        >
                          {isSuspended ? 'UNSUSPEND' : 'SUSPEND'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grant & Role Configuration Modal */}
      {grantModalOpen && selectedUser && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[var(--ui-color-ff7179d5c2,#0c0b14)] border border-white/20 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-xs text-viola-400 font-bold uppercase">
                  // GOVERNANCE CONFIGURATION
                </div>
                <div className="text-sm font-bold text-white font-sans">
                  {selectedUser.displayName} ({selectedUser.email})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGrantModalOpen(false)}
                className="p-1 border border-white/10 hover:border-white/30 text-muted-foreground hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Role & Status */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] text-muted-foreground uppercase font-bold mb-1">
                  ROLE
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as any)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white focus:outline-none focus:border-viola-500"
                >
                  <option value="STAFF">STAFF</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-muted-foreground uppercase font-bold mb-1">
                  STATUS
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white focus:outline-none focus:border-viola-500"
                >
                  <option value="APPROVED">APPROVED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>
            </div>

            {/* Model Grants Section */}
            {editRole === 'STAFF' && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground">
                    MODEL ACCESS &amp; CUSTOM ALIASES
                  </span>
                  <button
                    type="button"
                    onClick={handleAddGrantRow}
                    className="px-2 py-0.5 bg-white/5 border border-white/15 hover:border-white/30 text-[10px] text-white flex items-center gap-1 uppercase"
                  >
                    <Plus className="w-3 h-3" /> ADD MODEL
                  </button>
                </div>

                <div className="max-h-48 overflow-y-auto space-y-2">
                  {editGrants.map((grant, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/10">
                      <select
                        value={grant.modelId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditGrants(editGrants.map((g, i) => (i === idx ? { ...g, modelId: val } : g)));
                        }}
                        className="flex-1 p-1 bg-transparent border border-white/10 text-xs text-white focus:outline-none"
                      >
                        {globalModels.map((m) => (
                          <option key={m.id} value={m.id} className="bg-[var(--ui-color-ff7179d5c2,#0c0b14)]">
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
                        className="flex-1 p-1 bg-transparent border border-white/10 text-xs text-white focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={() => handleRemoveGrantRow(idx)}
                        className="p-1 text-muted-foreground hover:text-red-400"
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
                className="px-3 py-1.5 border border-white/10 hover:border-white/30 text-xs text-muted-foreground hover:text-white uppercase"
              >
                CANCEL
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveGrantsAndStatus}
                className="px-4 py-1.5 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-xs font-bold text-white uppercase disabled:opacity-50"
              >
                {saving ? 'SAVING...' : 'SAVE GOVERNANCE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
