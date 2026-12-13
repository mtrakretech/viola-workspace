import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { calendarPanel, calendarRow } from '../ai/calendarMotion';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bold, CheckSquare, Italic, List, ListOrdered, Pencil, Table2, Undo2, Rows3, Columns3, Check, X, Paperclip, FileDown, Camera, ScanLine, Share, MoreHorizontal, SquarePen, Type } from 'lucide-react';
import './note-editor.css';
import { NoteSketch } from './NoteSketch';

import { BackIcon } from '../common/BackIcon';
const prefix = '<!--viola-rich-->';
const tags = new Set('P DIV BR H2 B STRONG I EM UL OL LI TABLE TBODY THEAD TR TD TH INPUT'.split(' '));

function clean(html: string) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const result = document.createElement('div');
  function copy(node: Node, parent: HTMLElement) {
    if (node.nodeType === Node.TEXT_NODE) { parent.append(document.createTextNode(node.textContent || '')); return; }
    if (!(node instanceof Element) || ['SCRIPT', 'STYLE'].includes(node.tagName)) return;
    const tag = node.tagName;
    if (!tags.has(tag)) { node.childNodes.forEach(child => copy(child, parent)); return; }
    const element = document.createElement(tag.toLowerCase());
    if (tag === 'INPUT') {
      if (node.getAttribute('type') !== 'checkbox') return;
      element.setAttribute('type', 'checkbox');
      element.setAttribute('aria-label', 'Checklist item');
      element.setAttribute('contenteditable', 'false');
      if (node.hasAttribute('checked')) element.setAttribute('checked', '');
    }
    node.childNodes.forEach(child => copy(child, element));
    parent.append(element);
  }
  parsed.body.childNodes.forEach(node => copy(node, result));
  return result.innerHTML;
}

export function noteText(body: string) {
  if (!body.startsWith(prefix)) return body;
  return new DOMParser().parseFromString(body.slice(prefix.length), 'text/html').body.textContent || '';
}

type NoteAttachment = { id: string; name: string };
export function NoteEditor({ id, body, onChange, onDraw, drawing, sketch, onSketchSave, attachments, onAttachmentsChange, title, onTitleChange, onDone, onBack, onNew }: { id: string; body: string; onChange: (body: string) => void; onDraw: () => void; drawing: boolean; sketch?: string; onSketchSave: (image: string) => void; attachments: NoteAttachment[]; onAttachmentsChange: (attachments: NoteAttachment[]) => Promise<void>; title: string; onTitleChange: (value: string) => void; onDone: () => Promise<void>; onBack: () => void; onNew: () => void }) {
  const [editing, setEditing] = useState(false);
  const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({});
  const selectionFormatting = useRef(false);
  const applyingFormat = useRef(false);
  const formatCommands: Record<string, string> = {Bold:'bold', Italic:'italic', 'Bulleted list':'insertUnorderedList', 'Numbered list':'insertOrderedList'};
  useEffect(() => {
    const sync = () => {
      const selection = window.getSelection();
      const el = editor.current;
      if (!el || !selection?.rangeCount || !el.contains(selection.anchorNode) || !el.contains(selection.focusNode)) { setActiveFormats({}); return; }
      if (selection.isCollapsed && selectionFormatting.current && !applyingFormat.current) {
        selectionFormatting.current = false;
        // End inline formatting for subsequent typing; selected text keeps its style.
        for (const command of ['bold','italic']) if (document.queryCommandState(command)) document.execCommand(command, false);
      }
      range.current = selection.getRangeAt(0).cloneRange();
      setActiveFormats(Object.fromEntries(Object.entries(formatCommands).map(([label,command]) => [label,document.queryCommandState(command)])));
    };
    document.addEventListener('selectionchange', sync);
    return () => document.removeEventListener('selectionchange', sync);
  }, [id]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [formatOpen, setFormatOpen] = useState(false);
  const [savingDone, setSavingDone] = useState(false);
  async function done() { setSavingDone(true); try { save(); await onDone(); (document.activeElement as HTMLElement)?.blur(); setEditing(false); if (drawing) onDraw(); } catch { setAttachmentStatus('Could not save. Please try Done again.'); } finally { setSavingDone(false); } }
  async function share() { const text = title + '\n' + noteText(body); try { if (navigator.share) await navigator.share({title,text}); else { await navigator.clipboard.writeText(text); setAttachmentStatus('Note copied'); } } catch {} }
  const reduced = useReducedMotion();
  const [tableOpen, setTableOpen] = useState(false);
  const [rows, setRows] = useState(2);
  const [columns, setColumns] = useState(2);
  const [boardHeight, setBoardHeight] = useState(() => Math.max(720, typeof window === 'undefined' ? 900 : window.innerHeight));
  const editor = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const attachmentInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const scanInput = useRef<HTMLInputElement>(null);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;
  const [attachmentStatus, setAttachmentStatus] = useState('');
  const [uploading, setUploading] = useState(false);
  const sketchRef = useRef(sketch);
  sketchRef.current = sketch;
  const titleRef = useRef(title);
  titleRef.current = title;
  const [undoCount, setUndoCount] = useState(0);
  const textBurstOpen = useRef(false);
  const textBurstTimer = useRef<number | null>(null);
  const history = useRef<Array<{ type: 'text' | 'sketch' | 'title' | 'attachments' | 'drawing'; value: string }>>([]);
  function rememberAction(type: 'text' | 'sketch' | 'title' | 'attachments' | 'drawing', value: string) {
    if (history.current.at(-1)?.type === type && history.current.at(-1)?.value === value) return;
    if (type === 'text' && textBurstOpen.current) {
      if (textBurstTimer.current !== null) window.clearTimeout(textBurstTimer.current);
      textBurstTimer.current = window.setTimeout(() => { textBurstOpen.current = false; textBurstTimer.current = null; }, 450);
      return;
    }
    if (type === 'text') {
      textBurstOpen.current = true;
      textBurstTimer.current = window.setTimeout(() => { textBurstOpen.current = false; textBurstTimer.current = null; }, 450);
    }
    history.current.push({ type, value });
    if (history.current.length > 50) history.current.shift();
    setUndoCount(history.current.length);
  }
  function undo() {
    const action = history.current.pop();
    if (!action) return;
    setUndoCount(history.current.length);
    if (action.type === 'sketch') { sketchRef.current = action.value || undefined; onSketchSave(action.value); return; }
    if (action.type === 'drawing') { onDraw(); return; }
    if (action.type === 'title') { titleRef.current = action.value; onTitleChange(action.value); return; }
    if (action.type === 'attachments') { const previous = JSON.parse(action.value) as NoteAttachment[]; attachmentsRef.current = previous; void onAttachmentsChange(previous).catch(() => { rememberAction('attachments', JSON.stringify(attachmentsRef.current)); setAttachmentStatus('Undo failed; attachment changes were restored.'); }); return; }
    if (editor.current) { editor.current.innerHTML = action.value; range.current = null; save(); }
  }
  useLayoutEffect(() => {
    const el = editor.current;
    if (!el) return;
    range.current = null;
    if (body.startsWith(prefix)) el.innerHTML = clean(body.slice(prefix.length));
    else el.textContent = body;
  // The browser owns the live editor DOM and caret until the note changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  function remember() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editor.current?.contains(selection.anchorNode) && editor.current.contains(selection.focusNode)) range.current = selection.getRangeAt(0).cloneRange();
  }
  function save() {
    if (editor.current) onChange(prefix + clean(editor.current.innerHTML));
  }
  async function upload(file: File) {
    if (uploading) { setAttachmentStatus('Wait for the current upload to finish.'); return; }
    if (file.size > 10 * 1024 * 1024 || !file.size) { setAttachmentStatus('Choose a file between 1 byte and 10 MB.'); return; }
    if (attachmentsRef.current.length >= 50) { setAttachmentStatus('This note already has 50 attachments.'); return; }
    setUploading(true); setAttachmentStatus('Uploading…');
    try {
      const csrf = await fetch('/clients-calendar/workspace/csrf', { credentials: 'same-origin' });
      if (!csrf.ok) throw new Error('Could not authenticate upload.');
      const { token } = await csrf.json();
      const form = new FormData(); form.append('file', file);
      const response = await fetch('/clients-calendar/workspace/note-attachments', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': token }, body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.id !== 'string' || typeof data.name !== 'string') throw new Error(data.message || 'Could not upload attachment.');
      const previous = attachmentsRef.current;
      const next = [...previous, { id: data.id, name: data.name }];
      attachmentsRef.current = next; await onAttachmentsChange(next); rememberAction('attachments', JSON.stringify(previous)); setAttachmentStatus('Attachment added.');
    } catch (error) { setAttachmentStatus(error instanceof Error ? `Attachment could not be saved: ${error.message}` : 'Attachment could not be saved.'); } finally { setUploading(false); }
  }

  function run(command: string, value?: string) {
    const el = editor.current;
    if (!el) return;
    rememberAction('text', el.innerHTML);
    el.focus();
    const selection = window.getSelection();
    if (selection && range.current && el.contains(range.current.commonAncestorContainer)) {
      selection.removeAllRanges(); selection.addRange(range.current);
    } else if (selection && !el.contains(selection.anchorNode)) {
      const end = document.createRange(); end.selectNodeContents(el); end.collapse(false);
      selection.removeAllRanges(); selection.addRange(end);
    }
    applyingFormat.current = true;
    selectionFormatting.current = Boolean(selection && !selection.isCollapsed);
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(command, false, value);
    applyingFormat.current = false;
    setActiveFormats(Object.fromEntries(Object.entries(formatCommands).map(([label,cmd]) => [label,document.queryCommandState(cmd)])));
    remember();
    save();
  }
  const actions = [
    [Bold, 'Bold', () => run('bold')],
    [Italic, 'Italic', () => run('italic')],
    [List, 'Bulleted list', () => run('insertUnorderedList')],
    [ListOrdered, 'Numbered list', () => run('insertOrderedList')],
    [Table2, 'Table', () => setTableOpen(value => !value)],
    [Paperclip, 'Attach file', () => attachmentInput.current?.click()],
    [Pencil, 'Draw', () => { setEditing(true); rememberAction('drawing', String(drawing)); onDraw(); }],
  ] as const;
  return <div className="iphone-note-editor flex min-h-0 flex-1 flex-col" data-editing={editing}>
    <header className="iphone-note-navigation"><button type="button" aria-label="Back to notes" onClick={onBack}><BackIcon size={22}/></button><div className="iphone-note-top-actions"><button type="button" aria-label="Undo" onMouseDown={e => e.preventDefault()} onClick={undo}><Undo2 size={22}/></button>{editing && <button type="button" className="iphone-note-done" aria-label="Done and save note" disabled={savingDone} onMouseDown={e => e.preventDefault()} onClick={() => void done()}><Check size={24}/></button>}</div></header>
    {moreOpen && <div className="iphone-note-more"><button type="button" onClick={() => {onNew();setMoreOpen(false);}}>New note</button><button type="button" onClick={() => void done()}>Save note</button></div>}
    {!editing && <div className="iphone-note-date">{new Date().toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'})}</div>}

    <div aria-label="Note formatting" data-expanded={editing || formatOpen} className="iphone-note-toolbar mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center justify-start sm:justify-center gap-0 overflow-x-auto rounded-full border border-white/10 bg-white/5 p-1 my-2 sm:max-w-full">
      {actions.map(([Icon, label, action]) => <button type="button" key={label} title={label} aria-label={label} aria-pressed={label in formatCommands ? Boolean(activeFormats[label]) : label === 'Draw' ? drawing : label === 'Table' ? tableOpen : undefined} onPointerDown={event => { if (label in formatCommands || label === 'Table') event.preventDefault(); }} onMouseDown={event => event.preventDefault()} onClick={action} className="grid size-9 shrink-0 place-items-center rounded-full text-zinc-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-amber-200 sm:size-10"><Icon size={16}/></button>)}
    </div>
    {!editing && <button type="button" className="iphone-note-compose" aria-label="New note" onClick={() => { if (drawing) onDraw(); onNew(); }}><SquarePen size={23}/></button>}
    <input ref={attachmentInput} type="file" accept="image/*,application/pdf,.txt,.md,.csv,.doc,.docx,.xls,.xlsx" className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} />
    <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} />
    <input ref={scanInput} type="file" accept="image/*,application/pdf" capture="environment" className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} />
    {attachmentStatus && <p role="status" className="mb-2 text-xs text-zinc-400">{attachmentStatus}</p>}
    <div aria-label="Note attachments" className="mb-2 flex flex-wrap gap-2 empty:hidden"><AnimatePresence initial={false}>{attachments.map(attachment => <motion.div layout {...(reduced ? { transition: { duration: 0 } } : calendarRow)} key={attachment.id} className="note-attachment-preview flex max-w-full items-center gap-1 rounded-xl bg-white/5 text-sm"><a href={`/clients-calendar/workspace/note-attachments/${encodeURIComponent(attachment.id)}`} download={attachment.name} className="flex min-w-0 items-center gap-2 px-3 py-2 text-zinc-200">{/\.(png|jpe?g|gif|webp|avif|heic)$/i.test(attachment.name) ? <img src={`/clients-calendar/workspace/note-attachments/${encodeURIComponent(attachment.id)}`} alt="Note image" className="note-image-preview" /> : <><FileDown size={16}/><span className="truncate">{attachment.name}</span></>}</a><button type="button" aria-label={`Remove ${attachment.name}`} onClick={() => { const previous = attachmentsRef.current; const next = previous.filter(item => item.id !== attachment.id); rememberAction('attachments', JSON.stringify(previous)); attachmentsRef.current = next; void onAttachmentsChange(next).catch(() => setAttachmentStatus('Could not save attachment changes. Retry saving the note.')); }} className="rounded-lg p-2 text-zinc-400 hover:text-white"><X size={16}/></button></motion.div>)}</AnimatePresence></div>
    <input onFocus={() => setEditing(true)} aria-label="Note title" placeholder="Title" maxLength={500} value={title} onBeforeInput={() => rememberAction('title', titleRef.current)} onChange={event => { titleRef.current = event.target.value; onTitleChange(event.target.value); }} className="w-full !bg-transparent text-2xl sm:text-3xl font-bold outline-none placeholder:text-zinc-600" />
    <AnimatePresence initial={false}>{tableOpen && <motion.div key="table-size" {...(reduced ? { transition: { duration: 0 } } : calendarPanel)} className="mx-auto my-2 flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#222327] p-2 text-sm" role="group" aria-label="Table size">
      <label className="flex items-center gap-1.5 rounded-lg bg-zinc-700 px-2" title="Rows"><Rows3 size={16}/><input aria-label="Rows" type="number" min={1} max={20} value={rows} onChange={e => setRows(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className="w-10 bg-transparent py-2 outline-none" /></label>
      <label className="flex items-center gap-1.5 rounded-lg bg-zinc-700 px-2" title="Columns"><Columns3 size={16}/><input aria-label="Columns" type="number" min={1} max={10} value={columns} onChange={e => setColumns(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} className="w-10 bg-transparent py-2 outline-none" /></label>
      <button type="button" aria-label="Insert table" title="Insert table" className="rounded-lg bg-[#f4e8be] p-2 text-black" onClick={() => { const row = '<tr>' + '<td><br></td>'.repeat(columns) + '</tr>'; run('insertHTML', '<table><tbody>' + row.repeat(rows) + '</tbody></table><div><br></div>'); setTableOpen(false); }}><Check size={18}/></button>
      <button type="button" aria-label="Cancel table" title="Cancel" onClick={() => setTableOpen(false)} className="rounded-lg p-2 hover:bg-white/10"><X size={18}/></button>
    </motion.div>}</AnimatePresence>
    <div className="relative flex-1 min-h-0 overflow-auto">
    <div className="relative" style={{ minHeight: boardHeight }}>
    <div ref={editor} onFocus={() => setEditing(true)} role="textbox" aria-label="Note body" aria-multiline="true" contentEditable suppressContentEditableWarning
      data-placeholder="Start writing…" style={{ minHeight: boardHeight }} className="viola-note-editor min-h-full flex-1 overflow-auto py-3 outline-none"
      onBeforeInput={() => { if (editor.current) rememberAction('text', editor.current.innerHTML); }} onInput={() => { remember(); save(); }} onKeyUp={remember} onPointerUp={remember} onBlur={remember}
      onPaste={event => { event.preventDefault(); document.execCommand('insertText', false, event.clipboardData.getData('text/plain')); save(); }}
      onClick={event => { if (event.target instanceof HTMLInputElement) { if (editor.current) rememberAction('text', editor.current.innerHTML); event.target.toggleAttribute('checked', event.target.checked); save(); } }}
      onDrop={event => event.preventDefault()}/>
    <AnimatePresence initial={false}>{(drawing || sketch) && <motion.div key="sketch" {...(reduced ? { transition: { duration: 0 } } : calendarPanel)} className="notes-sketch-layer"><NoteSketch image={sketch} active={drawing} onSave={onSketchSave} onBeforeStroke={image => rememberAction('sketch', image)} onImageHeight={height => setBoardHeight(current => Math.max(current, Math.ceil(height)))} onExtend={() => setBoardHeight(height => height + Math.max(600, window.innerHeight))} /></motion.div>}</AnimatePresence>
    </div>
    </div>
  </div>;
}
