import { copyChatText } from '../../lib/copy-chat-text';
import { ChatLink } from './ChatLink';
import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Brain, Check, Copy, Pencil, GitFork } from 'lucide-react';
import { AttachmentPreview } from './AttachmentPreview';
export type ChatAttachment = { id: string; originalName: string; mimeType: string };
export function ChatMessage({ role, content, attachments = [], onSaveMemory, savingMemory, canSaveMemory, onFork, onEdit }: { role: string; content: string; attachments?: ChatAttachment[]; onSaveMemory?: () => void; savingMemory?: boolean; canSaveMemory?: boolean; onFork?: () => void; onEdit?: (text: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(content);
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const copy = async () => {
    setCopyError(false);
    try { await copyChatText(content); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setCopied(false); setCopyError(true); }
  };
  return <div className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`group flex min-w-0 max-w-[90%] flex-col ${role === 'user' ? 'items-end' : 'items-start'}`}><div className={`w-fit min-w-0 max-w-full px-3.5 py-2 text-sm leading-6 ${role === 'user' ? 'rounded-2xl border border-white/10 bg-[#292d32] text-zinc-100' : 'text-zinc-100'}`}>
    {!!attachments.length && <div className="mb-3 flex flex-wrap gap-2">{attachments.map(attachment => <AttachmentPreview key={attachment.id} attachment={attachment} downloadable={role === 'assistant'}/>)}</div>}
    {editing ? <div className="min-w-[min(70vw,24rem)]"><textarea aria-label="Edit message" autoFocus value={draft} maxLength={20000} onChange={event => setDraft(event.target.value)} className="w-full resize-y rounded-xl bg-black/20 p-2 text-zinc-100" rows={4}/><p className="mt-1 text-xs text-zinc-400">Later replies stay unchanged when you save.</p>{editError && <p role="alert" className="text-xs text-rose-300">{editError}</p>}<div className="mt-2 flex justify-end gap-2"><button type="button" onClick={() => setEditing(false)} className="rounded-lg px-2 py-1">Cancel</button><button type="button" disabled={saving || !draft.trim()} onClick={async () => { if (!onEdit) return; setSaving(true); setEditError(''); try { await onEdit(draft.trim()); setEditing(false); } catch (error) { setEditError(error instanceof Error ? error.message : 'Could not save message.'); } finally { setSaving(false); } }} className="rounded-lg bg-zinc-900 px-3 py-1 text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button></div></div> : content ? <div className="ai-markdown break-words"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ children, href }) => <ChatLink href={href}>{children}</ChatLink> }}>{content}</ReactMarkdown></div> : attachments.length ? null : <span className="ai-thinking" role="status" data-ui-copy="copy-2253d7a5e01a">Thinking...</span>}
    </div>
    <div className={`chat-message-action-row mt-1 flex max-w-full flex-wrap items-center gap-0.5 text-zinc-400 ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
    {role === 'assistant' && content && onSaveMemory && <button type="button" onClick={onSaveMemory} disabled={!canSaveMemory || savingMemory} aria-label={savingMemory ? 'Saving to client memory' : 'Save to client memory'} title={!canSaveMemory ? 'Select a client to save this response to its memory' : 'Save to client memory'} className="chat-message-actions rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200 disabled:opacity-40"><Brain size={15}/></button>}
    {content && <button type="button" onClick={copy} aria-label={copied ? 'Copied' : role === 'user' ? 'Copy prompt' : 'Copy response'} className="chat-message-actions rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200">{copied ? <Check size={15}/> : <Copy size={15}/>}</button>}
    {copyError && <span role="status" className="ml-2 text-xs">Copy unavailable. Select the message to copy it manually.</span>}
    {onEdit && <button type="button" onClick={() => { setDraft(content); setEditing(true); }} aria-label="Edit message" title="Edit message" className="chat-message-actions rounded-lg p-1.5 hover:bg-white/10"><Pencil size={15}/></button>}
    {onFork && <button type="button" onClick={onFork} aria-label="Fork chat" title="Fork chat" className="chat-message-actions rounded-lg p-1.5 hover:bg-white/10"><GitFork size={15}/></button>}
    </div>
  </div></div>;
}
