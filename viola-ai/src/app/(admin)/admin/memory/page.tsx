'use client';

import { useState, useEffect } from 'react';
import {
  Brain,
  FileText,
  Save,
  Trash2,
  RefreshCw,
  Clock,
  History,
  Zap,
  CheckCircle2,
  AlertCircle,
  Hash,
  User,
  Terminal,
  Loader2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { formatBytes } from '@/lib/utils';

interface UserOption {
  id: string;
  displayName: string;
  email: string;
}

interface MemoryFileSummary {
  id: string;
  path: string;
  description: string;
  version: string;
  sizeBytes: number;
  updatedAt: string;
  isShared?: boolean;
}

interface AuditLogItem {
  id: string;
  path: string;
  action: string;
  diff: string | null;
  actor: string;
  createdAt: string;
}
interface RevisionItem { id: string; version: string; createdAt: string; }

export default function AdminMemoryBrowserPage() {
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [files, setFiles] = useState<MemoryFileSummary[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [currentContent, setCurrentContent] = useState<string>('');
  const [currentVersion, setCurrentVersion] = useState<string>('');
  const [audits, setAudits] = useState<AuditLogItem[]>([]);
  const [viewTab, setViewTab] = useState<'files' | 'audits'>('files');
  const [copyTargets, setCopyTargets] = useState<string[]>([]);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);

  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [consolidating, setConsolidating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function loadUsers() {
      try {
        const res = await fetch('/api/admin/users');
        if (res.ok) {
          const data = await res.json();
          setUsers(data.users || []);
          if (data.users?.length > 0) {
            setSelectedUserId(data.users[0].id);
          }
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadUsers();
  }, []);

  useEffect(() => {
    if (!selectedUserId) return;
    fetchUserMemory();
    fetchAudits();
  }, [selectedUserId]);

  const fetchUserMemory = async () => {
    if (!selectedUserId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/memory?userId=${selectedUserId}`);
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files || []);
        if (data.files?.length > 0) {
          loadFile(data.files[0].path);
        } else {
          setSelectedPath('');
          setCurrentContent('');
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAudits = async () => {
    if (!selectedUserId) return;
    try {
      const res = await fetch(`/api/admin/memory?userId=${selectedUserId}&audits=true`);
      if (res.ok) {
        const data = await res.json();
        setAudits(data.audits || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadFile = async (path: string) => {
    setSelectedPath(path);
    setIsEditing(false);
    try {
      const res = await fetch(`/api/admin/memory?userId=${selectedUserId}&path=${encodeURIComponent(path)}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentContent(data.file?.content || '');
        setCurrentVersion(data.file?.version || '');
        const history = await fetch(`/api/admin/memory?userId=${selectedUserId}&path=${encodeURIComponent(path)}&revisions=true`);
        setRevisions(history.ok ? ((await history.json()).revisions || []) : []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const restoreRevision = async (revisionId: string) => {
    const res = await fetch('/api/admin/memory', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: selectedUserId, path: selectedPath, action: 'restore_revision', revisionId }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setStatusMessage({ type: 'error', text: data.error || `Restore failed (${res.status}).` });
    await loadFile(selectedPath);
    setStatusMessage({ type: 'success', text: `Restored ${data.version}.` });
  };

  const handleSaveEdit = async () => {
    if (!selectedPath || !selectedUserId) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/memory', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedUserId,
          path: selectedPath,
          content: currentContent,
          if_version: currentVersion,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');

      setStatusMessage({ type: 'success', text: `Saved ${selectedPath} [Version: ${data.version}]` });
      setCurrentVersion(data.version);
      setIsEditing(false);
      fetchUserMemory();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleConsolidate = async () => {
    if (!selectedUserId) return;
    setConsolidating(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/memory', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selectedUserId, action: 'consolidate' }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Consolidation failed');

      setStatusMessage({
        type: 'success',
        text: `Compacted ${data.result?.consolidatedCount || 0} files. Saved tokens & deduplicated memories.`,
      });
      fetchUserMemory();
      fetchAudits();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message });
    } finally {
      setConsolidating(false);
    }
  };

  const handleBulkCopy = async () => {
    if (!selectedPath || !copyTargets.length) return;
    const res = await fetch('/api/admin/memory', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: selectedUserId, path: selectedPath, action: 'bulk_copy', targetUserIds: copyTargets }) });
    const data = await res.json();
    setStatusMessage(res.ok ? { type: 'success', text: `Copied to ${data.copied} users.` } : { type: 'error', text: data.error || 'Bulk copy failed.' });
  };

  const toggleShared = async () => {
    if (!selectedPath) return;
    const file = files.find((item) => item.path === selectedPath);
    const res = await fetch('/api/admin/memory', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: selectedUserId, path: selectedPath, action: 'set_shared', isShared: !file?.isShared }) });
    if (res.ok) { setStatusMessage({ type: 'success', text: file?.isShared ? 'File is private.' : 'File shared with all approved staff.' }); fetchUserMemory(); }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)] font-mono">
      {/* Header */}
      <header className="h-12 border-b border-white/10 px-4 flex items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 bg-viola-400" />
          <span className="font-bold text-xs text-white uppercase tracking-wider">
            GLOBAL MEMORY BROWSER // AUDIT TRAIL
          </span>

          {/* User selector */}
          <div className="flex items-center gap-1.5 ml-2">
            <span className="text-[10px] text-muted-foreground">USER:</span>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="p-1 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white focus:outline-none focus:border-viola-500"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id} className="bg-[var(--ui-color-ff7179d5c2,#0c0b14)]">
                  {u.displayName} ({u.email})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {selectedPath && <details className="relative"><summary className="cursor-pointer px-3 py-1 border border-white/15 text-xs">BULK ASSIGN</summary><div className="absolute right-0 z-20 mt-1 w-64 border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-3 shadow-2xl"><div className="max-h-40 overflow-y-auto space-y-1">{users.filter((u) => u.id !== selectedUserId).map((u) => <label key={u.id} className="flex gap-2 text-[10px]"><input type="checkbox" checked={copyTargets.includes(u.id)} onChange={(e) => setCopyTargets(e.target.checked ? [...copyTargets, u.id] : copyTargets.filter((id) => id !== u.id))} />{u.email}</label>)}</div><button type="button" onClick={handleBulkCopy} className="mt-2 w-full border border-viola-400 bg-viola-600 p-1 text-[10px]">COPY FILE</button></div></details>}
          <button
            type="button"
            disabled={consolidating}
            onClick={handleConsolidate}
            className="px-3 py-1 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-white text-xs uppercase font-bold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{consolidating ? 'COMPACTING...' : 'TRIGGER COMPACTION'}</span>
          </button>
        </div>
      </header>

      {/* Main Split Grid */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left File List */}
        <div className="h-44 w-full border-b border-white/10 bg-[var(--ui-color-8b969826d8,#090810)] flex flex-col md:h-auto md:w-72 md:border-b-0 md:border-r">
          {/* Tab Switcher */}
          <div className="flex border-b border-white/10 text-xs">
            <button
              type="button"
              onClick={() => setViewTab('files')}
              className={`flex-1 p-2 uppercase font-bold text-[10px] transition ${
                viewTab === 'files'
                  ? 'bg-viola-950/60 text-white border-b-2 border-viola-400'
                  : 'text-muted-foreground hover:text-white'
              }`}
            >
              FILES ({files.length})
            </button>
            <button
              type="button"
              onClick={() => setViewTab('audits')}
              className={`flex-1 p-2 uppercase font-bold text-[10px] transition ${
                viewTab === 'audits'
                  ? 'bg-viola-950/60 text-white border-b-2 border-viola-400'
                  : 'text-muted-foreground hover:text-white'
              }`}
            >
              AUDIT LOGS ({audits.length})
            </button>
          </div>

          {/* List Content */}
          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-white/5">
            {viewTab === 'files' ? (
              files.map((file) => {
                const isSelected = file.path === selectedPath;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => loadFile(file.path)}
                    className={`w-full p-2.5 text-left transition ${
                      isSelected
                        ? 'bg-[var(--ui-color-df10124e3b,#13111e)] border-l-2 border-viola-400 text-white'
                        : 'hover:bg-white/[0.02] text-muted-foreground hover:text-white'
                    }`}
                  >
                    <div className="font-bold text-xs truncate text-white">{file.path}</div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-0.5">
                      <span>{formatBytes(file.sizeBytes)}</span>
                      <span>Ver: {file.version}</span>
                    </div>
                  </button>
                );
              })
            ) : (
              audits.map((a) => (
                <div key={a.id} className="p-2.5 text-xs text-muted-foreground space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-viola-300">{a.action}</span>
                    <span>{new Date(a.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <div className="text-[11px] text-white truncate">{a.path}</div>
                  <div className="text-[10px] text-muted-foreground">Actor: {a.actor}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Editor / Markdown View */}
        <div className="min-w-0 flex-1 flex flex-col bg-[var(--ui-color-99caaa3535,#07060a)] overflow-hidden">
          {selectedPath ? (
            <>
              {/* File Header Bar */}
              <div className="h-10 border-b border-white/10 px-4 flex items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">{selectedPath}</span>
                  <span className="text-[10px] text-viola-400">[{currentVersion}]</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(!isEditing)}
                    className="px-2.5 py-1 border border-white/15 hover:border-white/30 text-[10px] uppercase font-bold text-white transition"
                  >
                    {isEditing ? 'VIEW MARKDOWN' : 'EDIT RAW'}
                  </button>

                  {isEditing && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveEdit}
                      className="px-3 py-1 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-[10px] uppercase font-bold text-white transition disabled:opacity-50"
                    >
                      {saving ? 'SAVING...' : 'SAVE EDITS'}
                    </button>
                  )}
                  <button type="button" onClick={() => void toggleShared()} className="border border-white/15 px-2 py-1 text-[10px]">{files.find((file) => file.path === selectedPath)?.isShared ? 'UNSHARE' : 'SHARE STAFF'}</button>
                </div>
              </div>

              {statusMessage && (
                <div
                  className={`p-2 border-b text-xs ${
                    statusMessage.type === 'success'
                      ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                      : 'bg-red-950/40 border-red-500/50 text-red-300'
                  }`}
                >
                  {statusMessage.text}
                </div>
              )}

              {revisions.length > 0 && <div className="border-b border-white/10 bg-[var(--ui-color-8b969826d8,#090810)] px-4 py-2"><div className="mb-1 text-[10px] text-muted-foreground">REVISION HISTORY</div><div className="flex gap-2 overflow-x-auto">{revisions.map((revision) => <button key={revision.id} type="button" onClick={() => void restoreRevision(revision.id)} className="shrink-0 border border-white/15 px-2 py-1 text-[10px] text-viola-300 hover:border-viola-400">RESTORE {revision.version}</button>)}</div></div>}

              {/* Editor / Markdown Render Body */}
              <div className="flex-1 p-4 overflow-y-auto">
                {isEditing ? (
                  <textarea
                    value={currentContent}
                    onChange={(e) => setCurrentContent(e.target.value)}
                    className="w-full h-full p-3 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-white font-mono text-xs focus:outline-none focus:border-viola-500 resize-none"
                  />
                ) : (
                  <div className="prose prose-invert max-w-none text-xs">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {currentContent}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-xs text-muted-foreground">
              Select a memory file from the sidebar to inspect or edit.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
