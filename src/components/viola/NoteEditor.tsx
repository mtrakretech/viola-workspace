import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bold, CheckSquare, Italic, List, ListOrdered, Pencil, Table2, Undo2, Rows3, Columns3, Check, X, Paperclip, FileDown, Camera, ScanLine } from 'lucide-react';
import './note-editor.css';
import { NoteSketch } from './NoteSketch';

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
export function NoteEditor({ id, body, onChange, onDraw, drawing, sketch, onSketchSave, attachments, onAttachmentsChange, title, onTitleChange }: { id: string; body: string; onChange: (body: string) => void; onDraw: () => void; drawing: boolean; sketch?: string; onSketchSave: (image: string) => void; attachments: NoteAttachment[]; onAttachmentsChange: (attachments: NoteAttachment[]) => Promise<void>; title: string; onTitleChange: (value: string) => void }) {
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
  const [recording, setRecording] = useState(false);
  const [recordingError, setRecordingError] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);
  const sketchRef = useRef(sketch);
  sketchRef.current = sketch;
  const titleRef = useRef(title);
  titleRef.current = title;
  const [undoCount, setUndoCount] = useState(0);
  const textBurstOpen = useRef(false);
  const textBurstTimer = useRef<number | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; recorder.current?.stream.getTracks().forEach(track => track.stop()); if (recorder.current?.state === 'recording') recorder.current.stop(); }; }, []);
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
  async function recordAudio() {
    if (recording) { recorder.current?.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setRecordingError('Audio recording is not supported by this browser.'); return; }
    try {
      setRecordingError('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { stream.getTracks().forEach(track => track.stop()); return; }
      let media: MediaRecorder;
      try { media = new MediaRecorder(stream); } catch (error) { stream.getTracks().forEach(track => track.stop()); throw error; }
      const chunks: Blob[] = [];
      media.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      media.onerror = () => { chunks.length = 0; if (alive.current) setRecordingError('Audio recording failed.'); };
      media.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        recorder.current = null;
        if (!alive.current) return;
        setRecording(false);
        const blob = new Blob(chunks, { type: media.mimeType || 'audio/webm' });
        if (blob.size) void upload(new File([blob], `Recording-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.${blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'}`, { type: blob.type }));
        else setRecordingError('No audio was recorded.');
      };
      recorder.current = media; media.start(); setRecording(true);
    } catch (error) { setRecordingError(error instanceof Error ? error.message : 'Microphone access failed.'); }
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
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(command, false, value);
    remember();
    save();
  }
  const actions = [
    [Bold, 'Bold', () => run('bold')],
    [Italic, 'Italic', () => run('italic')],
    [CheckSquare, 'Checklist', () => run('insertHTML', '<div><input type="checkbox" contenteditable="false" aria-label="Checklist item"> Item</div><div><br></div>')],
    [List, 'Bulleted list', () => run('insertUnorderedList')],
    [ListOrdered, 'Numbered list', () => run('insertOrderedList')],
    [Table2, 'Table', () => setTableOpen(value => !value)],
    [Paperclip, 'Attach file', () => attachmentInput.current?.click()],
    [Camera, 'Add photo', () => cameraInput.current?.click()],
    [ScanLine, 'Scan document', () => scanInput.current?.click()],
    [Undo2, `Undo (${undoCount})`, undo],
    [Pencil, 'Draw', () => { rememberAction('drawing', String(drawing)); onDraw(); }],
  ] as const;
  return <div className="flex min-h-0 flex-1 flex-col">
    <div aria-label="Note formatting" className="mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center justify-center gap-0 overflow-x-auto rounded-full border border-white/10 bg-white/5 p-1 my-2 sm:max-w-full">
      {actions.map(([Icon, label, action]) => <button type="button" key={label} title={label} aria-label={label} onMouseDown={event => event.preventDefault()} onClick={action} className="grid size-9 shrink-0 place-items-center rounded-full text-zinc-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-amber-200 sm:size-10"><Icon size={16}/></button>)}
    </div>
    <input ref={attachmentInput} type="file" accept="image/*,application/pdf,.txt,.md,.csv,.doc,.docx,.xls,.xlsx" className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} />
    <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} />
    <input ref={scanInput} type="file" accept="image/*,application/pdf" capture="environment" className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} />
    {attachmentStatus && <p role="status" className="mb-2 text-xs text-zinc-400">{attachmentStatus}</p>}
    <div className="mb-2 flex flex-wrap items-center gap-2"><button type="button" disabled={uploading && !recording} onClick={() => void recordAudio()} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10 disabled:opacity-40">{recording ? 'Stop recording' : 'Record audio'}</button>{recordingError && <span role="alert" className="text-xs text-rose-300">{recordingError}</span>}</div>
    {attachments.length > 0 && <div aria-label="Note attachments" className="mb-2 flex flex-wrap gap-2">{attachments.map(attachment => <div key={attachment.id} className="flex max-w-full items-center gap-1 rounded-xl bg-white/5 text-sm"><a href={`/clients-calendar/workspace/note-attachments/${encodeURIComponent(attachment.id)}`} download={attachment.name} className="flex min-w-0 items-center gap-2 px-3 py-2 text-zinc-200"><FileDown size={16}/><span className="truncate">{attachment.name}</span></a><button type="button" aria-label={`Remove ${attachment.name}`} onClick={() => { const previous = attachmentsRef.current; const next = previous.filter(item => item.id !== attachment.id); rememberAction('attachments', JSON.stringify(previous)); attachmentsRef.current = next; void onAttachmentsChange(next).catch(() => setAttachmentStatus('Could not save attachment changes. Retry saving the note.')); }} className="rounded-lg p-2 text-zinc-400 hover:text-white"><X size={16}/></button></div>)}</div>}
    <input aria-label="Note title" placeholder="Title" maxLength={500} value={title} onBeforeInput={() => rememberAction('title', titleRef.current)} onChange={event => { titleRef.current = event.target.value; onTitleChange(event.target.value); }} className="w-full !bg-transparent text-2xl sm:text-3xl font-bold outline-none placeholder:text-zinc-600" />
    {tableOpen && <div className="mx-auto my-2 flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#222327] p-2 text-sm" role="group" aria-label="Table size">
      <label className="flex items-center gap-1.5 rounded-lg bg-zinc-700 px-2" title="Rows"><Rows3 size={16}/><input aria-label="Rows" type="number" min={1} max={20} value={rows} onChange={e => setRows(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className="w-10 bg-transparent py-2 outline-none" /></label>
      <label className="flex items-center gap-1.5 rounded-lg bg-zinc-700 px-2" title="Columns"><Columns3 size={16}/><input aria-label="Columns" type="number" min={1} max={10} value={columns} onChange={e => setColumns(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} className="w-10 bg-transparent py-2 outline-none" /></label>
      <button type="button" aria-label="Insert table" title="Insert table" className="rounded-lg bg-[#f4e8be] p-2 text-black" onClick={() => { const row = '<tr>' + '<td><br></td>'.repeat(columns) + '</tr>'; run('insertHTML', '<table><tbody>' + row.repeat(rows) + '</tbody></table><div><br></div>'); setTableOpen(false); }}><Check size={18}/></button>
      <button type="button" aria-label="Cancel table" title="Cancel" onClick={() => setTableOpen(false)} className="rounded-lg p-2 hover:bg-white/10"><X size={18}/></button>
    </div>}
    <div className="relative flex-1 min-h-0 overflow-auto">
    <div className="relative" style={{ minHeight: boardHeight }}>
    <div ref={editor} role="textbox" aria-label="Note body" aria-multiline="true" contentEditable suppressContentEditableWarning
      data-placeholder="Start writing…" style={{ minHeight: boardHeight }} className="viola-note-editor min-h-full flex-1 overflow-auto py-3 outline-none"
      onBeforeInput={() => { if (editor.current) rememberAction('text', editor.current.innerHTML); }} onInput={() => { remember(); save(); }} onKeyUp={remember} onPointerUp={remember} onBlur={remember}
      onPaste={event => { event.preventDefault(); document.execCommand('insertText', false, event.clipboardData.getData('text/plain')); save(); }}
      onClick={event => { if (event.target instanceof HTMLInputElement) { if (editor.current) rememberAction('text', editor.current.innerHTML); event.target.toggleAttribute('checked', event.target.checked); save(); } }}
      onDrop={event => event.preventDefault()}/>
    {(drawing || sketch) && <NoteSketch image={sketch} active={drawing} onSave={onSketchSave} onBeforeStroke={image => rememberAction('sketch', image)} onImageHeight={height => setBoardHeight(current => Math.max(current, Math.ceil(height)))} onExtend={() => setBoardHeight(height => height + Math.max(600, window.innerHeight))} />}
    </div>
    </div>
  </div>;
}
