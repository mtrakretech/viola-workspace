import { SatisfyingDeleteModal } from '../common/SatisfyingDeleteModal';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { calendarEase, calendarRow, calendarPanel } from '../ai/calendarMotion';
import React, { useEffect, useRef, useState } from 'react';
import { NotebookPen, PanelLeft, Plus, Search, Trash2 } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { hasNoteContent } from './noteDraft';
import { NoteEditor, noteText } from './NoteEditor';

import { BackIcon } from '../common/BackIcon';
type Note = { id: string; title: string; body: string; updatedAt: string; sketch?: string; attachments?: Array<{ id: string; name: string }> };
export function NotesView({ onClose }: { onClose: () => void }) {
  const reduced = useReducedMotion();
  useEffect(() => {
    const viewport = window.visualViewport;
    const resize = () => document.documentElement.style.setProperty('--notes-visual-height', `${viewport?.height || window.innerHeight}px`);
    resize(); viewport?.addEventListener('resize', resize); viewport?.addEventListener('scroll', resize);
    return () => { viewport?.removeEventListener('resize', resize); viewport?.removeEventListener('scroll', resize); document.documentElement.style.removeProperty('--notes-visual-height'); };
  }, []);
  const [notes, setNotes] = useState<Note[]>([]);
  const notesRef = useRef<Note[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [mobileEditor, setMobileEditor] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sketching, setSketching] = useState(false);
  useEffect(() => setSketching(false), [selected]);
  const [status, setStatus] = useState('Loading…');
  const loaded = useRef(false);
  const saveVersion = useRef(0);
  const queue = useRef(Promise.resolve());
  useEffect(() => { let active = true; workspaceRequest('notes').then(data => { if (!active) return; notesRef.current = data.notes || []; setNotes(notesRef.current); setSelected(data.notes?.[0]?.id || null); loaded.current = true; setStatus(''); }).catch(() => { if (active) setStatus('Could not load notes. Please reopen to retry.'); }); return () => { active = false; }; }, []);
  function save(next: Note[]): Promise<void> {
    next = next.filter(hasNoteContent);
    notesRef.current = next;
    setNotes(next);
    setStatus('Saving…');
    const version = ++saveVersion.current;
    const task = queue.current.then(async () => {
      try {
        await workspaceRequest('notes', { notes: next });
        if (version === saveVersion.current) setStatus('Saved');
      } catch (error) {
        if (version === saveVersion.current) setStatus(error instanceof Error ? `Could not save: ${error.message}` : 'Could not save');
        throw error;
      }
    });
    queue.current = task.catch(() => {});
    // Most edits are fire-and-forget; callers requiring confirmation can still await task.
    void task.catch(() => {});
    return task;
  }
  function showNote(id: string) {
    setSelected(id);
    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    setMobileEditor(isMobile);
    setSidebarOpen(!isMobile);
  }
  function create() { if (!loaded.current) return; setSketching(false); const n = { id: crypto.randomUUID(), title: '', body: '', updatedAt: new Date().toISOString() }; notesRef.current = [n, ...notesRef.current]; setNotes(notesRef.current); showNote(n.id); }
  const current = notes.find(n => n.id === selected);
  function updateNote(id: string, patch: Partial<Note>): Promise<void> { if (!notesRef.current.some(n => n.id === id)) return Promise.reject(new Error('The note no longer exists.')); notesRef.current = notesRef.current.map(n => n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n); setNotes(notesRef.current); setStatus('Unsaved'); return Promise.resolve(); }
  function update(patch: Partial<Note>) { if (current) void updateNote(current.id, patch).catch(() => {}); }
  function remove(id: string) { setDeleteTarget(id); }
  async function confirmRemove(id: string) {
    // Wait for earlier edits and only update the visible list after the server saves.
    const task = queue.current.then(async () => {
      if (!notesRef.current.some(note => note.id === id)) throw new Error('The note no longer exists.');
      const next = notesRef.current.filter(note => note.id !== id);
      await workspaceRequest('notes', { notes: next });
      notesRef.current = next;
      setNotes(next);
      setStatus('Saved');
      setSelected(current => current === id ? next[0]?.id || null : current);
      if (id === selected) setMobileEditor(false);
    });
    queue.current = task.catch(() => {});
    await task;
  }
  const filtered = [...notes].sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)).filter(n => `${n.title} ${noteText(n.body)}`.toLowerCase().includes(query.toLowerCase()));
  const groups = ['Today', 'Previous 7 days', 'Earlier'].map(label => ({ label, items: filtered.filter(n => { const d = new Date(n.updatedAt); const days = (Date.now() - d.getTime()) / 86400000; return label === 'Today' ? d.toDateString() === new Date().toDateString() : label === 'Previous 7 days' ? days < 7 && d.toDateString() !== new Date().toDateString() : days >= 7; }) })).filter(g => g.items.length);
  return <MotionConfig reducedMotion="user"><div className="notes-motion flex flex-1 min-h-0 flex-col bg-[#0c0d10] text-zinc-100 pt-0">
    <header className={`${mobileEditor ? 'hidden md:flex' : 'flex'} min-h-14 items-center gap-3 px-4 sm:px-6 py-2`}><button onClick={onClose} aria-label="Back to tools" className="notes-header-back grid h-[35px] w-[35px] shrink-0 place-items-center rounded-full bg-white/5 hover:bg-white/10 p-0"><BackIcon size={19}/></button><div><h1 className="font-semibold">Notes</h1><p className="hidden sm:block text-xs text-zinc-500">A little space for your ideas</p></div>{status.startsWith('Could not save') && <button type="button" onClick={() => save(notes)} className="text-xs text-[#f4e8be]">Retry</button>}<label className="notes-desktop-search"><Search size={17}/><input aria-label="Search all notes" placeholder="Search" value={query} onChange={event => setQuery(event.target.value)}/></label><span className="sr-only" role="status" title={status}>{status}</span><button onClick={create} aria-label="New note" disabled={!loaded.current} className="notes-header-new ml-auto grid h-[35px] w-[35px] shrink-0 place-items-center rounded-full bg-[#f4e8be] text-zinc-950 p-0 text-sm font-semibold disabled:opacity-40"><Plus size={17}/></button></header>
    <div className="relative flex flex-1 min-h-0 w-full overflow-hidden"><aside data-open={sidebarOpen} inert={!sidebarOpen} className={`notes-sidebar ${mobileEditor ? 'absolute inset-y-0 left-0 z-20 flex w-[min(88vw,22rem)] bg-[#0c0d10] shadow-2xl md:relative md:inset-auto md:z-auto md:w-[clamp(13rem,24vw,20rem)] md:shadow-none' : 'flex w-full md:w-[clamp(13rem,24vw,20rem)]'} flex-col shrink-0 md:border-r border-white/10 min-h-0 p-4 sm:p-5`}><div className="flex items-center justify-between mb-4"><div><h2 className="text-2xl font-bold tracking-tight">All Notes</h2><p className="text-xs text-zinc-500 mt-1">{notes.length} {notes.length === 1 ? 'note' : 'notes'}</p></div></div><label className="flex items-center gap-2 bg-[#1c1d21] rounded-xl px-3 text-zinc-400"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="w-full bg-transparent py-2.5 outline-none text-sm text-white"/></label><div className="notes-list-scroll flex-1 min-h-0 overflow-y-auto mt-5 space-y-5"><AnimatePresence initial={false}>{groups.map(group => <motion.div layout="position" {...(reduced ? {} : calendarRow)} key={group.label}><h3 className="text-sm font-semibold mb-2 px-1">{group.label}</h3><div className="rounded-2xl overflow-hidden bg-[#1b1c20]"><AnimatePresence initial={false}>{group.items.map(n => <motion.div layout="position" {...(reduced ? {} : calendarRow)} transition={{ duration: reduced ? 0 : .32, ease: calendarEase }} key={n.id} className="relative group notes-list-row"><button aria-pressed={selected === n.id} onClick={() => showNote(n.id)} className={`block text-left w-full pl-4 pr-12 py-3 border-b border-white/5 last:border-0 ${selected === n.id ? 'bg-white/10' : 'hover:bg-white/5'}`}><div className="font-semibold truncate text-sm">{n.title || 'New Note'}</div><div className="text-xs text-zinc-400 truncate mt-1">{new Date(n.updatedAt).toLocaleDateString()} · {noteText(n.body) || 'No additional text'}</div></button><button type="button" aria-label={`Delete ${n.title || 'New Note'}`} onClick={() => remove(n.id)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-zinc-400 hover:text-red-400 hover:bg-white/10"><Trash2 size={16}/></button></motion.div>)}</AnimatePresence></div></motion.div>)}</AnimatePresence>{!filtered.length && <p className="py-6 text-sm text-zinc-500">{query ? 'No matching notes.' : 'Your notes will appear here.'}</p>}</div></aside>
    <section className={`${mobileEditor || !sidebarOpen ? 'flex' : 'hidden'} md:flex flex-1 min-w-0 min-h-0 flex-col`}>{current ? <><div className="notes-old-date order-first relative flex min-h-11 items-center justify-center px-5 pt-1"><button type="button" aria-label={sidebarOpen ? 'Hide notes list' : 'Show notes list'} onClick={() => setSidebarOpen(value => !value)} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-zinc-300 hover:bg-white/10"><PanelLeft size={18}/></button><span className="truncate text-center text-[11px] text-zinc-500">{new Date(current.updatedAt).toLocaleString()}</span></div><div onClick={() => { if (mobileEditor && sidebarOpen) setSidebarOpen(false); }} className="flex flex-col flex-1 min-h-0 relative w-full px-3 sm:px-10 pt-2"><AnimatePresence initial={false}><motion.div key={current.id} {...(reduced ? {} : calendarPanel)} className="flex flex-1 min-h-0 flex-col"><NoteEditor onDone={() => save(notesRef.current)} onBack={() => { notesRef.current = notesRef.current.filter(hasNoteContent); setNotes(notesRef.current); setMobileEditor(false); setSidebarOpen(true); }} onNew={create} id={current.id} body={current.body} onChange={body => update({ body })} onDraw={() => setSketching(value => !value)} drawing={sketching} sketch={current.sketch} onSketchSave={sketch => update({ sketch })} attachments={current.attachments || []} onAttachmentsChange={attachments => updateNote(current.id, { attachments })} title={current.title} onTitleChange={title => update({ title })} /></motion.div></AnimatePresence></div></> : <div className="m-auto text-center text-zinc-500"><NotebookPen className="mx-auto mb-3" size={32}/><p>Select a note or create a new one</p></div>}</section></div><SatisfyingDeleteModal isOpen={deleteTarget !== null} title="Delete note?" itemName={notes.find(note => note.id === deleteTarget)?.title || 'New Note'} description="Delete this note and its contents?" onClose={() => setDeleteTarget(null)} onConfirmDelete={() => deleteTarget ? confirmRemove(deleteTarget) : Promise.reject(new Error('Select a note to delete.'))} /></div></MotionConfig>;
}
