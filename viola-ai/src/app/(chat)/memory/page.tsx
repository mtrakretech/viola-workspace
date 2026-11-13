'use client';
import { confirmDelete } from '../../../lib/confirmDelete';


import { useState, useEffect } from 'react';
import {
  Brain,
  FileText,
  Save,
  Trash2,
  Plus,
  RefreshCw,
  Clock,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  Hash,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { formatBytes } from '@/lib/utils';

interface MemoryFileSummary {
  path: string;
  description: string;
  version: string;
  sizeBytes: number;
  updatedAt: string;
  isShared?: boolean;
}

interface MemoryRevisionItem { id: string; version: string; createdAt: string; }

export default function UserMemoryPage() {
  const [files, setFiles] = useState<MemoryFileSummary[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('/profile.md');
  const [currentContent, setCurrentContent] = useState<string>('');
  const [currentVersion, setCurrentVersion] = useState<string>('');
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [revisions, setRevisions] = useState<MemoryRevisionItem[]>([]);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/memory');
      const data = await res.json();
      if (res.ok) {
        setFiles(data.files || []);
        if (data.files?.length > 0) {
          const defaultFile = data.files.find((f: any) => f.path === '/profile.md') || data.files[0];
          loadFile(defaultFile.path);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadFile = async (path: string) => {
    setSelectedPath(path);
    setMessage(null);
    try {
      const res = await fetch(`/api/memory?path=${encodeURIComponent(path)}`);
      const data = await res.json();
      if (res.ok && data.file) {
        setCurrentContent(data.file.content);
        setCurrentVersion(data.file.version);
        setIsEditing(false);
        const revisionsResponse = await fetch(`/api/memory?path=${encodeURIComponent(path)}&revisions=true`);
        setRevisions(revisionsResponse.ok ? ((await revisionsResponse.json()).revisions || []) : []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const restoreRevision = async (revisionId: string) => {
    const res = await fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'restore_revision', path: selectedPath, revisionId }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage({ type: 'error', text: data.error || `Restore failed (${res.status}).` });
    await loadFile(selectedPath);
    setMessage({ type: 'success', text: 'Revision restored.' });
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: selectedPath,
          content: currentContent,
          if_version: currentVersion || 'new',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Failed to save file' });
      } else {
        setMessage({ type: 'success', text: `Memory file saved [Ver: ${data.version}]` });
        setCurrentVersion(data.version);
        setIsEditing(false);
        fetchFiles();
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const createFile = () => {
    const name = window.prompt('Memory file path, e.g. /topics/project.md');
    if (!name) return;
    const path = name.startsWith('/') ? name : `/${name}`;
    const normalized = path.endsWith('.md') ? path : `${path}.md`;
    setSelectedPath(normalized);
    setCurrentVersion('');
    setCurrentContent(`---\nname: ${normalized.split('/').pop()?.replace(/\.md$/, '')}\ndescription: Describe this memory topic\n---\n\n`);
    setIsEditing(true);
    setMessage(null);
  };

  const deleteFile = async () => {
    if (!currentVersion || !await confirmDelete(`Delete ${selectedPath}?`)) return;
    const res = await fetch(`/api/memory?path=${encodeURIComponent(selectedPath)}&if_version=${encodeURIComponent(currentVersion)}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) return setMessage({ type: 'error', text: data.error || 'Failed to delete file' });
    setSelectedPath('');
    setCurrentContent('');
    setCurrentVersion('');
    setMessage({ type: 'success', text: 'Memory file deleted.' });
    fetchFiles();
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)] font-mono">
      {/* Header */}
      <header className="h-12 border-b border-white/10 px-4 flex items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href="/chat"
            className="p-1 border border-white/10 hover:border-white/30 text-muted-foreground hover:text-white transition"
            title="Back to Chat"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="w-2 h-2 bg-viola-400" />
          <span className="font-bold text-xs text-white uppercase tracking-wider" data-ui-copy="copy-c65e6fb9c27d">
            PERSISTENT MEMORY WORKSPACE // USER PROFILE &amp; PREFERENCES
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={createFile} className="px-2.5 py-1 border border-viola-500/50 text-viola-300 hover:text-white text-xs uppercase flex items-center gap-1.5 transition"><Plus className="w-3 h-3" /><span data-ui-copy="copy-759592f775ea">NEW</span></button>
          <button
            type="button"
            onClick={fetchFiles}
            className="px-2.5 py-1 border border-white/15 hover:border-white/30 text-white text-xs uppercase flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span data-ui-copy="copy-6fc25d04d9f5">SYNC</span>
          </button>
        </div>
      </header>

      {/* Main Split Grid */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Files List */}
        <div className="h-44 w-full border-b border-white/10 bg-[var(--ui-color-8b969826d8,#090810)] flex flex-col md:h-auto md:w-64 md:border-b-0 md:border-r">
          <div className="p-2.5 border-b border-white/10 text-[10px] text-muted-foreground uppercase font-bold">
            // MEMORY FILES [{files.length}]
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-white/5">
            {files.map((file) => {
              const isSelected = file.path === selectedPath;
              return (
                <button
                  key={file.path}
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
            })}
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
                    {isEditing ? <span data-ui-copy="copy-9133cee9eb51">{"VIEW MARKDOWN"}</span> : <span data-ui-copy="copy-6f8964075ba9">{"EDIT RAW"}</span>}
                  </button>

                  {isEditing && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSave}
                      className="px-3 py-1 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-[10px] uppercase font-bold text-white transition disabled:opacity-50"
                    >
                      {saving ? <span data-ui-copy="copy-b0c535bf4719">{"SAVING..."}</span> : <span data-ui-copy="copy-677e83e017c2">{"SAVE MEMORY"}</span>}
                    </button>
                  )}
                  <button type="button" disabled={!currentVersion} onClick={deleteFile} className="p-1 text-red-400 hover:text-red-300 disabled:opacity-30" title="Delete memory file"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>

              {message && (
                <div
                  className={`p-2 border-b text-xs ${
                    message.type === 'success'
                      ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                      : 'bg-red-950/40 border-red-500/50 text-red-300'
                  }`}
                >
                  {message.text}
                </div>
              )}

              {revisions.length > 0 && <div className="border-b border-white/10 bg-[var(--ui-color-8b969826d8,#090810)] px-4 py-2"><div className="mb-1 text-[10px] text-muted-foreground" data-ui-copy="copy-014908c99bfe">REVISION HISTORY</div><div className="flex gap-2 overflow-x-auto">{revisions.map((revision) => <button key={revision.id} type="button" onClick={() => void restoreRevision(revision.id)} className="shrink-0 border border-white/15 px-2 py-1 text-[10px] text-viola-300 hover:border-viola-400">RESTORE {revision.version}</button>)}</div></div>}

              {/* Editor / Markdown Body */}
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
            <div className="flex-1 flex items-center justify-center p-8 text-center text-xs text-muted-foreground" data-ui-copy="copy-b0e18e6c6fa1">
              Select a memory file to inspect or edit.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
