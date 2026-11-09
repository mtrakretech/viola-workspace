'use client';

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
    try {
      const res = await fetch('/api/admin/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok) {
        setModels(data.models || []);
        setSuccess(data.message);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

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
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.id.toLowerCase().includes(search.toLowerCase())
  );

  const activeCount = models.filter((m) => m.isActive).length;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)] font-mono">
      {/* Header Bar */}
      <header className="h-12 border-b border-white/10 px-4 flex items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-viola-400" />
          <span className="font-bold text-xs text-white uppercase tracking-wider">
            9ROUTER LIVE MODEL CONTROL
          </span>
          <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 border border-white/10 bg-white/5">
            {activeCount}/{models.length} ACTIVE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleBulkToggle(activeCount > 0 ? 'disableAll' : 'enableAll')}
            className="px-2.5 py-1 border border-white/15 hover:border-white/30 text-white text-[11px] uppercase flex items-center gap-1 transition"
          >
            <Ban className="w-3 h-3 text-red-400" />
            <span>{activeCount > 0 ? 'DISABLE ALL' : 'ENABLE ALL'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/20 text-white text-[11px] uppercase font-bold flex items-center gap-1 transition"
          >
            <Plus className="w-3 h-3 text-viola-400" />
            <span>ADD MODEL</span>
          </button>

          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncNineRouter}
            className="px-3 py-1 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-white text-[11px] uppercase font-bold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'SYNCING...' : 'SYNC 9ROUTER'}</span>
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

        {/* Filter and View Toggle */}
        <div className="flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="SEARCH BY MODEL ID OR NAME..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[var(--ui-color-dfb660dae9,#0b0a12)] border border-white/15 text-xs text-white placeholder-muted-foreground/50 focus:outline-none focus:border-viola-500"
            />
          </div>

          <div className="flex items-center gap-1 border border-white/10 bg-[var(--ui-color-dfb660dae9,#0b0a12)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2 py-1 uppercase text-[10px] font-bold ${
                viewMode === 'cards' ? 'bg-viola-950/80 text-white' : 'text-muted-foreground'
              }`}
            >
              CARDS
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2 py-1 uppercase text-[10px] font-bold ${
                viewMode === 'table' ? 'bg-viola-950/80 text-white' : 'text-muted-foreground'
              }`}
            >
              EXCEL TABLE
            </button>
          </div>
        </div>

        {/* Loading Indicator */}
        {loading ? (
          <div className="p-16 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-viola-400" />
            <span>FETCHING LIVE MODELS...</span>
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
                      ? 'bg-[var(--ui-color-d177705cb3,#0b0a14)] border-white/15 hover:border-viola-500/40'
                      : 'bg-[var(--ui-color-5053fddbe1,#06050a)] border-white/5 opacity-60'
                  }`}
                >
                  <div>
                    {/* Header with Icon & Copy */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 bg-viola-950 border border-viola-500/30 text-viola-300 flex items-center justify-center text-[10px] font-bold">
                          AI
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {m.id}
                          </div>
                          <div className="text-[10px] text-muted-foreground truncate">
                            {m.name}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopy(m.id)}
                        className="p-1 border border-white/10 hover:border-white/30 text-muted-foreground hover:text-white transition"
                        title="Copy model ID"
                      >
                        {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>

                    {/* Metadata Badges */}
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-2">
                      <span className="px-1 border border-white/10 bg-white/5">
                        {m.contextSize ? `${Math.round(m.contextSize / 1000)}K` : '128K'}
                      </span>
                      {m.supportsTools && (
                        <span className="text-viola-400 font-bold">TOOLS</span>
                      )}
                      <span>{m._count.grants} user(s)</span>
                    </div>
                  </div>

                  {/* Toggle Button */}
                  <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between">
                    <span className={`text-[10px] font-bold ${m.isActive ? 'text-emerald-400' : 'text-zinc-500'}`}>
                      {m.isActive ? '● ONLINE' : '○ DISABLED'}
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
                      {m.isActive ? 'DISABLE' : 'ENABLE'}
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Quick Add Model Card */}
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="p-4 border border-dashed border-white/20 hover:border-viola-500/60 bg-[var(--ui-color-8b969826d8,#090810)]/50 hover:bg-[var(--ui-color-4da4a75476,#12101e)]/60 transition flex flex-col items-center justify-center text-center group min-h-[110px]"
            >
              <Plus className="w-5 h-5 text-viola-400 mb-1 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-white uppercase">+ ADD CUSTOM MODEL</span>
              <span className="text-[10px] text-muted-foreground">Specify raw 9router ID</span>
            </button>
          </div>
        ) : (
          /* Table View */
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[var(--ui-color-ff7179d5c2,#0c0b14)] text-[10px] text-muted-foreground uppercase tracking-wider">
                  <th className="p-2.5 border-r border-white/10 font-bold">MODEL ID</th>
                  <th className="p-2.5 border-r border-white/10 font-bold">NAME</th>
                  <th className="p-2.5 border-r border-white/10 font-bold">CONTEXT</th>
                  <th className="p-2.5 border-r border-white/10 font-bold">GRANTS</th>
                  <th className="p-2.5 border-r border-white/10 font-bold">STATUS</th>
                  <th className="p-2.5 text-right font-bold">TOGGLE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-[11px]">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-white/[0.02]">
                    <td className="p-2.5 border-r border-white/10 font-bold text-white flex items-center justify-between">
                      <span>{m.id}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(m.id)}
                        className="p-1 text-muted-foreground hover:text-white"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </td>
                    <td className="p-2.5 border-r border-white/10 text-muted-foreground">{m.name}</td>
                    <td className="p-2.5 border-r border-white/10 text-muted-foreground">{m.contextSize ? `${Math.round(m.contextSize / 1000)}K` : '128K'}</td>
                    <td className="p-2.5 border-r border-white/10 text-viola-400">{m._count.grants} user(s)</td>
                    <td className="p-2.5 border-r border-white/10">
                      <span className={`px-1.5 py-0.5 text-[10px] border ${
                        m.isActive ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                      }`}>
                        {m.isActive ? 'ONLINE' : 'DISABLED'}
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
                        {m.isActive ? 'DISABLE' : 'ENABLE'}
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
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[var(--ui-color-ff7179d5c2,#0c0b14)] border border-white/20 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="text-xs font-bold text-white uppercase flex items-center gap-2">
                <Plus className="w-4 h-4 text-viola-400" />
                <span>// REGISTER 9ROUTER MODEL</span>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 border border-white/10 text-muted-foreground hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddModel} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">
                  Raw 9router Model Identifier (Required)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. cx/gpt-5.6-sol"
                  value={newModelId}
                  onChange={(e) => setNewModelId(e.target.value)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-viola-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">
                  Friendly Display Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. GPT 5.6 Sol"
                  value={newModelName}
                  onChange={(e) => setNewModelName(e.target.value)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-viola-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">
                  Context Window (Tokens)
                </label>
                <input
                  type="number"
                  value={newContextSize}
                  onChange={(e) => setNewContextSize(parseInt(e.target.value) || 128000)}
                  className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white focus:outline-none focus:border-viola-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-1.5 border border-white/10 text-xs text-muted-foreground hover:text-white uppercase"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={adding || !newModelId.trim()}
                  className="px-4 py-1.5 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-xs font-bold text-white uppercase disabled:opacity-50"
                >
                  {adding ? 'REGISTERING...' : 'REGISTER MODEL'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
