import { copyChatText } from '../../lib/copy-chat-text';
import type { PdfFile } from './PdfPreview';
import { ChatLink } from './ChatLink';
import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Brain, Check, Copy, Pencil, GitFork, Share2, Volume2, Square } from 'lucide-react';
import { AttachmentPreview, type PreviewAttachment } from './AttachmentPreview';
import { ImageGenerationLoader } from './ImageGenerationLoader';
import type { ChatActivity } from './chat-activity';
export type ChatAttachment = PreviewAttachment;
export function ChatMessage({ role, content, attachments = [], activity, durationMs, onSaveMemory, savingMemory, canSaveMemory, onFork, onEdit, onPreview }: { role: string; content: string; attachments?: ChatAttachment[]; activity?: ChatActivity | null; durationMs?: number; onSaveMemory?: () => void; savingMemory?: boolean; canSaveMemory?: boolean; onFork?: () => void; onEdit?: (text: string) => Promise<void>; onPreview?: (file: PdfFile) => void }) {
  const [imageLoading, setImageLoading] = useState(activity === 'image' && !attachments.length);
  const imageReady = attachments.some(attachment => attachment.mimeType.startsWith('image/'));
  useEffect(() => {
    if (activity === 'image' && !imageReady) { setImageLoading(true); return; }
    if (!imageLoading) return;
    if (!imageReady) { setImageLoading(false); return; }
    const timer = window.setTimeout(() => setImageLoading(false), 1400);
    return () => window.clearTimeout(timer);
  }, [activity, imageReady, imageLoading]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(content);
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const [actionError, setActionError] = useState('');
  useEffect(() => () => { if (speech.current) window.speechSynthesis?.cancel(); }, []);
  const readAloud = () => {
    setActionError('');
    if (speaking) { window.speechSynthesis.cancel(); speech.current = null; setSpeaking(false); return; }
    const utterance = new SpeechSynthesisUtterance(content);
    speech.current = utterance;
    utterance.onend = () => { speech.current = null; setSpeaking(false); };
    utterance.onerror = () => { speech.current = null; setSpeaking(false); };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };
  const copy = async () => {
    setCopyError(false);
    try { await copyChatText(content); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setCopied(false); setCopyError(true); }
  };
  return <article className={`ai-chat-message ai-chat-message-${role} flex ${role === 'user' ? 'justify-end' : 'justify-start'}`} aria-label={role === 'user' ? 'Your message' : 'Viola AI response'} aria-busy={Boolean(activity)}><div className={`ai-message-group group flex min-w-0 max-w-[90%] flex-col ${role === 'user' ? 'items-end' : 'items-start'}`}><div className={`ai-message-body w-fit min-w-0 max-w-full px-3.5 py-2 text-sm leading-6 ${role === 'user' ? 'rounded-2xl border border-white/10 bg-[#292d32] text-zinc-100' : 'text-zinc-100'}`}>
    {role === 'assistant' && durationMs !== undefined && !activity && <p className="ai-work-duration">Worked for {Math.max(1, Math.round(durationMs / 1000))}s</p>}
    {(activity || imageLoading) && <div className="ai-generation-status" role="status" aria-live="polite">
      <span>{imageLoading && imageReady ? 'Image ready' : activity === 'image' ? 'Creating image' : activity === 'file' ? 'Creating file' : activity === 'memory' ? 'Working with memory' : 'Thinking…'}</span>
      {imageLoading && <div className="ai-image-skeleton" aria-hidden="true"><ImageGenerationLoader complete={imageReady}/></div>}
    </div>}
    {!!attachments.length && !imageLoading && <div className="ai-message-attachments mb-3 flex flex-wrap gap-2">{attachments.map(attachment => <AttachmentPreview key={attachment.id} attachment={attachment} downloadable={role === 'assistant'}/>)}</div>}
    {editing ? <div className="min-w-[min(70vw,24rem)]"><textarea aria-label="Edit message" autoFocus value={draft} maxLength={20000} onChange={event => setDraft(event.target.value)} className="w-full resize-y rounded-xl bg-black/20 p-2 text-zinc-100" rows={4}/><p className="mt-1 text-xs text-zinc-400">Saving regenerates the reply. The previous branch remains in Alternatives.</p>{editError && <p role="alert" className="text-xs text-rose-300">{editError}</p>}<div className="mt-2 flex justify-end gap-2"><button type="button" onClick={() => setEditing(false)} className="rounded-lg px-2 py-1">Cancel</button><button type="button" disabled={saving || !draft.trim()} onClick={async () => { if (!onEdit) return; setSaving(true); setEditError(''); try { await onEdit(draft.trim()); setEditing(false); } catch (error) { setEditError(error instanceof Error ? error.message : 'Could not save message.'); } finally { setSaving(false); } }} className="rounded-lg bg-zinc-900 px-3 py-1 text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button></div></div> : content && !imageLoading ? <div className="ai-markdown break-words" dir="auto"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ children, href }) => <ChatLink href={href} onPreview={onPreview}>{children}</ChatLink> }}>{content}</ReactMarkdown></div> : attachments.length || activity ? null : <span className="ai-thinking" role="status" data-ui-copy="copy-2253d7a5e01a">Thinking...</span>}
    </div>
    <div className={`chat-message-action-row mt-1 flex max-w-full flex-wrap items-center gap-0.5 text-zinc-400 ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
    {role === 'assistant' && content && onSaveMemory && <button type="button" onClick={onSaveMemory} disabled={!canSaveMemory || savingMemory} aria-label={savingMemory ? 'Saving to client memory' : 'Save to client memory'} title={!canSaveMemory ? 'Save this response to a client’s memory' : 'Save to client memory'} className="chat-message-actions rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200 disabled:opacity-40"><Brain size={15}/></button>}
    {content && <button type="button" onClick={copy} aria-label={copied ? 'Copied' : role === 'user' ? 'Copy prompt' : 'Copy response'} className="chat-message-actions rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200">{copied ? <Check size={15}/> : <Copy size={15}/>}</button>}
    {copyError && <span role="status" className="ml-2 text-xs">Copy unavailable. Select the message to copy it manually.</span>}
    {role === 'assistant' && content && !activity && typeof window !== 'undefined' && 'speechSynthesis' in window && <button type="button" onClick={readAloud} aria-label={speaking ? 'Stop reading' : 'Read aloud'} title={speaking ? 'Stop reading' : 'Read aloud'} className="chat-message-actions rounded-lg p-1.5 hover:bg-white/10">{speaking ? <Square size={16}/> : <Volume2 size={18}/>}</button>}
    {role === 'assistant' && content && !activity && typeof navigator !== 'undefined' && Boolean(navigator.share) && <button type="button" onClick={async () => { setActionError(''); try { await navigator.share({ text: content }); } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setActionError('Sharing unavailable. Copy the response instead.'); } }} aria-label="Share response" title="Share response" className="chat-message-actions rounded-lg p-1.5 hover:bg-white/10"><Share2 size={17}/></button>}
    {actionError && <span role="status" className="text-xs">{actionError}</span>}
    {onEdit && <button type="button" onClick={() => { setDraft(content); setEditing(true); }} aria-label="Edit message" title="Edit message" className="chat-message-actions rounded-lg p-1.5 hover:bg-white/10"><Pencil size={15}/></button>}
    {onFork && <button type="button" onClick={onFork} aria-label="Fork chat" title="Fork chat" className="chat-message-actions rounded-lg p-1.5 hover:bg-white/10"><GitFork size={15}/></button>}
    </div>
  </div></article>;
}
