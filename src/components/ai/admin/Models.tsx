

import { useState, useEffect } from 'react';
import {
  Cpu,
  RefreshCw,
  Search,
  Check,
  X,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Terminal,
  Plus,
  Ban,
  Copy,
  SlidersHorizontal,
} from 'lucide-react';

interface ModelItem {
  id: string;
  name: string;
  contextSize: number | null;
  supportsTools: boolean;
  isActive: boolean;
  _count: {
    grants: number;
  };
}

export default function AdminModelsPage() {
  const [models, setModels] = useState<ModelItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Add Model Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newModelId, setNewModelId] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newContextSize, setNewContextSize] = useState(128000);
  const [adding, setAdding] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchModels = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/models');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch models');
      setModels(data.models || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModels();
  }, []);

  const handleSyncNineRouter = async () => {
    setSyncing(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to sync models from 9router');
      setSuccess(data.message);
      setModels(data.models || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleBulkToggle = async (action: 'enableAll' | 'disableAll') => {
    if (!window.confirm(`${action === 'enableAll' ? 'Enable' : 'Disable'} all models for staff?`)) return;
    try {
      const res = await fetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to update models.');
      setModels(data.models || []); setSuccess(data.message);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const bulkSelected = async (isActive: boolean) => { if (!selectedIds.length || !window.confirm(`${isActive ? 'Enable' : 'Disable'} ${selectedIds.length} selected models?`)) return; try { const res = await fetch('/api/admin/models', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'bulk', modelIds: selectedIds, isActive }) }); const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Unable to update models.'); setModels(data.models); setSelectedIds([]); setSuccess(data.message); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to update models.'); } };

  const handleToggleActive = async (modelId: string, currentActive: boolean) => {
    try {
      const res = await fetch('/api/admin/models', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelId, isActive: !currentActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update model');

      setModels(models.map((m) => (m.id === modelId ? { ...m, isActive: !currentActive } : m)));
    } catch (err: any) {
      setError(err.message);
    }
  };


  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModelId.trim()) return;
    setAdding(true);
    setError('');
    try {
      const res = await fetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add',
          modelId: newModelId.trim(),
          name: newModelName.trim(),
          contextSize: newContextSize,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add model');

      setModels(data.models || []);
      setSuccess(`Model ${newModelId} added successfully.`);
      setIsAddModalOpen(false);
      setNewModelId('');
      setNewModelName('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleCopy = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const filtered = models.filter(
    (m) => (m.name?.toLowerCase().includes(search.toLowerCase()) || m.id.toLowerCase().includes(search.toLowerCase())) && (statusFilter === 'all' || (statusFilter === 'active' ? m.isActive : !m.isActive))
  );

  const activeCount = models.filter((m) => m.isActive).length;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)] font-sans">
      {/* Header Bar */}
      <header className="min-h-12 border-b border-white/10 px-4 py-3 flex flex-wrap gap-3 items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-amber-700" />
          <span className="font-bold text-xs text-white uppercase tracking-wider">
            <span className="sm:hidden" data-ui-copy="copy-129230c8cd3c">Model control</span><span className="hidden sm:inline" data-ui-copy="copy-9ebd23657fff">9Router live model control</span>
          </span>
          <span className="whitespace-nowrap text-[10px] text-zinc-400 px-1.5 py-0.5 border border-white/10 bg-white/5">
            {activeCount}/{models.length}<span data-ui-copy="copy-56cb9ffb41f4">ACTIVE
          </span></span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleBulkToggle(activeCount > 0 ? 'disableAll' : 'enableAll')}
            className="px-2.5 py-1 border border-white/15 hover:border-white/30 text-white text-[11px] uppercase flex items-center gap-1 transition"
          >
            <Ban className="w-3 h-3 text-red-400" />
            <span>{activeCount > 0 ? <span data-ui-copy="copy-3e0ea1868503">{"DISABLE ALL"}</span> : <span data-ui-copy="copy-b579993a470f">{"ENABLE ALL"}</span>}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/20 text-white text-[11px] uppercase font-bold flex items-center gap-1 transition"
          >
            <Plus className="w-3 h-3 text-[var(--workspace-primary,#f4e8be)]" />
            <span data-ui-copy="copy-305a6b7a6850">ADD MODEL</span>
          </button>

          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncNineRouter}
            className="px-3 py-1 bg-amber-900 hover:bg-amber-800 border border-amber-300 text-white text-[11px] uppercase font-bold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? <span data-ui-copy="copy-13bc80369fcd">{"SYNCING..."}</span> : <span data-ui-copy="copy-ce58ff07f4c6">{"SYNC 9ROUTER"}</span>}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
        {error && (
          <div className="p-3 bg-red-950/40 border border-red-500/50 flex items-start gap-2 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 flex items-start gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2"><label className="text-xs text-zinc-400"><span data-ui-copy="copy-e6663821c9ad">Status </span><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="ml-2 rounded-lg border border-white/10 bg-[var(--ui-color-51bf92e542,#17171d)] px-2 py-2 text-white"><option value="all" data-ui-copy="copy-5774ad61d10b">All models</option><option value="active" data-ui-copy="copy-a1817858d906">Enabled</option><option value="inactive" data-ui-copy="copy-c8a2947e420b">Disabled</option></select></label><button type="button" onClick={fetchModels} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200" data-ui-copy="copy-c33d4e3dc40f">Refresh list</button><button type="button" onClick={() => setSelectedIds(current => filtered.every(m => current.includes(m.id)) ? current.filter(id => !filtered.some(m => m.id === id)) : Array.from(new Set([...current, ...filtered.map(m => m.id)])))} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200"><span data-ui-copy="copy-9c6846fca8a6">Select visible (</span>{filtered.length})</button>{selectedIds.length > 0 && <><span className="text-xs text-zinc-400">{selectedIds.length}<span data-ui-copy="copy-d743849e6763">selected</span></span><button onClick={() => bulkSelected(true)} className="rounded-lg border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300" data-ui-copy="copy-8cc37c1d3417">Enable selected</button><button onClick={() => bulkSelected(false)} className="rounded-lg border border-rose-500/30 px-3 py-2 text-xs text-rose-300" data-ui-copy="copy-ec73f8d39e4e">Disable selected</button><button onClick={() => setSelectedIds([])} className="text-xs text-zinc-400" data-ui-copy="copy-87c9034965b3">Clear</button></>}</div>
        {/* Filter and View Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[160px] flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Search models"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[var(--ui-color-dfb660dae9,#0b0a12)] border border-white/15 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-500" data-ui-placeholder="copy-9161688301fe"
            />
          </div>

          <div className="flex items-center gap-1 border border-white/10 bg-[var(--ui-color-dfb660dae9,#0b0a12)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2 py-1 uppercase text-[10px] font-bold ${
                viewMode === 'cards' ? 'bg-amber-950/80 text-white' : 'text-zinc-400'
              }`}
             data-ui-copy="copy-204bf74b5374">
              CARDS
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2 py-1 uppercase text-[10px] font-bold ${
                viewMode === 'table' ? 'bg-amber-950/80 text-white' : 'text-zinc-400'
              }`}
             data-ui-copy="copy-ea0a6c1ca409">
              EXCEL TABLE
            </button>
          </div>
        </div>

        {/* Loading Indicator */}
        {loading ? (
          <div className="p-16 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--workspace-primary,#f4e8be)]" />
            <span data-ui-copy="copy-eeaf9b296d70">FETCHING LIVE MODELS...</span>
          </div>
        ) : viewMode === 'cards' ? (
          /* Cards Grid View (Inspired by 9router Studio) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
            {filtered.map((m) => {
              const isCopied = copiedId === m.id;
              return (
                <div
                  key={m.id}
                  className={`p-3 border transition flex flex-col justify-between ${
                    m.isActive
                      ? 'bg-[var(--ui-color-d177705cb3,#0b0a14)] border-white/15 hover:border-amber-500/40'
                      : 'bg-[var(--ui-color-5053fddbe1,#06050a)] border-white/5 opacity-60'
                  }`}
                >
                  <div>
                    {/* Header with Icon & Copy */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <input type="checkbox" aria-label={`Select model ${m.id}`} checked={selectedIds.includes(m.id)} onChange={e => setSelectedIds(current => e.target.checked ? [...current, m.id] : current.filter(id => id !== m.id))} />
                        <div className="w-6 h-6 bg-amber-950 border border-amber-500/30 text-amber-200 flex items-center justify-center text-[10px] font-bold" data-ui-copy="copy-916869515391">
                          AI
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {m.id}
                          </div>
                          <div className="text-[10px] text-zinc-400 truncate">
                            {m.name}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopy(m.id)}
                        className="p-1 border border-white/10 hover:border-white/30 text-zinc-400 hover:text-white transition"
                        title="Copy model ID" data-ui-title="copy-8dd6b377e3b2"
                      >
                        {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>

                    {/* Metadata Badges */}
                    <div className="flex items-center gap-2 text-[10px] text-zinc-400 mt-2">
                      <span className="px-1 border border-white/10 bg-white/5">
                        {m.contextSize ? `${Math.round(m.contextSize / 1000)}K` : '128K'}
                      </span>
                      {m.supportsTools && (
                        <span className="text-[var(--workspace-primary,#f4e8be)] font-bold" data-ui-copy="copy-76c1a80750e5">TOOLS</span>
                      )}
                      <span>{m._count.grants}<span data-ui-copy="copy-337262dd37ea">user(s)</span></span>
                    </div>
                  </div>

                  {/* Toggle Button */}
                  <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between">
                    <span className={`text-[10px] font-bold ${m.isActive ? 'text-emerald-400' : 'text-zinc-500'}`}>
                      {m.isActive ? <span data-ui-copy="copy-770f076fde29">{"● ONLINE"}</span> : <span data-ui-copy="copy-de4f072b4a49">{"○ DISABLED"}</span>}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleToggleActive(m.id, m.isActive)}
                      className={`px-2 py-0.5 border text-[10px] font-bold uppercase transition ${
                        m.isActive
                          ? 'border-red-500/40 text-red-300 hover:bg-red-950/40'
                          : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40'
                      }`}
                    >
                      {m.isActive ? <span data-ui-copy="copy-152a5da19393">{"DISABLE"}</span> : <span data-ui-copy="copy-4e5745ee4098">{"ENABLE"}</span>}
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Quick Add Model Card */}
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="p-4 border border-dashed border-white/20 hover:border-amber-500/60 bg-[var(--ui-color-8b969826d8,#090810)]/50 hover:bg-[var(--ui-color-4da4a75476,#12101e)]/60 transition flex flex-col items-center justify-center text-center group min-h-[110px]"
            >
              <Plus className="w-5 h-5 text-[var(--workspace-primary,#f4e8be)] mb-1 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-white uppercase" data-ui-copy="copy-b0bdeb7ba672">+ ADD CUSTOM MODEL</span>
              <span className="text-[10px] text-zinc-400" data-ui-copy="copy-27a074e4d1bf">Specify raw 9router ID</span>
            </button>
          </div>
        ) : (
          /* Table View */
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[var(--ui-color-ff7179d5c2,#0c0b14)] text-[10px] text-zinc-400 uppercase tracking-wider">
                  <th className="p-2.5 border-r border-white/10 font-bold" data-ui-copy="copy-1a3069c5ab73">MODEL ID</th>
                  <th className="p-2.5 border-r border-white/10 font-bold" data-ui-copy="copy-f47af4f56682">NAME</th>
                  <th className="p-2.5 border-r border-white/10 font-bold" data-ui-copy="copy-e7e1a056c817">CONTEXT</th>
                  <th className="p-2.5 border-r border-white/10 font-bold" data-ui-copy="copy-318757fe5177">GRANTS</th>
                  <th className="p-2.5 border-r border-white/10 font-bold" data-ui-copy="copy-829036295830">STATUS</th>
                  <th className="p-2.5 text-right font-bold" data-ui-copy="copy-be95a648562a">TOGGLE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-[11px]">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-white/[0.02]">
                    <td className="p-2.5 border-r border-white/10 font-bold text-white flex items-center justify-between">
                      <span className="flex items-center gap-2"><input type="checkbox" aria-label={`Select model ${m.id}`} checked={selectedIds.includes(m.id)} onChange={e => setSelectedIds(current => e.target.checked ? [...current, m.id] : current.filter(id => id !== m.id))}/>{m.id}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(m.id)}
                        className="p-1 text-zinc-400 hover:text-white"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </td>
                    <td className="p-2.5 border-r border-white/10 text-zinc-400">{m.name}</td>
                    <td className="p-2.5 border-r border-white/10 text-zinc-400">{m.contextSize ? `${Math.round(m.contextSize / 1000)}K` : '128K'}</td>
                    <td className="p-2.5 border-r border-white/10 text-[var(--workspace-primary,#f4e8be)]">{m._count.grants}<span data-ui-copy="copy-337262dd37ea">user(s)</span></td>
                    <td className="p-2.5 border-r border-white/10">
                      <span className={`px-1.5 py-0.5 text-[10px] border ${
                        m.isActive ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                      }`}>
                        {m.isActive ? <span data-ui-copy="copy-540670403a26">{"ONLINE"}</span> : <span data-ui-copy="copy-9e2896e74c35">{"DISABLED"}</span>}
                      </span>
                    </td>
                    <td className="p-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(m.id, m.isActive)}
                        className={`px-2 py-0.5 border text-[10px] font-bold uppercase transition ${
                          m.isActive
                            ? 'border-red-500/40 text-red-300 hover:bg-red-950/40'
                            : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40'
                        }`}
                      >
                        {m.isActive ? <span data-ui-copy="copy-152a5da19393">{"DISABLE"}</span> : <span data-ui-copy="copy-4e5745ee4098">{"ENABLE"}</span>}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Custom Model Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/80 z-[1100] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[var(--ui-color-ff7179d5c2,#0c0b14)] border border-white/20 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="text-xs font-bold text-white uppercase flex items-center gap-2">
                <Plus className="w-4 h-4 text-[var(--workspace-primary,#f4e8be)]" />
                <span data-ui-copy="copy-77e0f6b92409">// REGISTER 9ROUTER MODEL</span>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 border border-white/10 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddModel} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase mb-1" data-ui-copy="copy-b45baf9b84bc">
                  Raw 9router Model Identifier (Required)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. cx/gpt-5.6-sol"
                  value={newModelId}
                  onChange={(e) => setNewModelId(e.target.value)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-amber-500" data-ui-placeholder="copy-88a64c8d3f54"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase mb-1" data-ui-copy="copy-ef50719508bc">
                  Friendly Display Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. GPT 5.6 Sol"
                  value={newModelName}
                  onChange={(e) => setNewModelName(e.target.value)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-amber-500" data-ui-placeholder="copy-b3ae966fe8be"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase mb-1" data-ui-copy="copy-bac139543c1c">
                  Context Window (Tokens)
                </label>
                <input
                  type="number"
                  value={newContextSize}
                  onChange={(e) => setNewContextSize(parseInt(e.target.value) || 128000)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-1.5 border border-white/10 text-xs text-zinc-400 hover:text-white uppercase"
                 data-ui-copy="copy-4f008304a48a">
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={adding || !newModelId.trim()}
                  className="px-4 py-1.5 bg-amber-900 hover:bg-amber-800 border border-amber-300 text-xs font-bold text-white uppercase disabled:opacity-50"
                >
                  {adding ? <span data-ui-copy="copy-993837b85195">{"REGISTERING..."}</span> : <span data-ui-copy="copy-992562777714">{"REGISTER MODEL"}</span>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
