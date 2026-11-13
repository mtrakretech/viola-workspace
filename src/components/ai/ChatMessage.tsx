import { copyChatText } from '../../lib/copy-chat-text';
import { ChatLink } from './ChatLink';
import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Brain, Check, Copy } from 'lucide-react';
import { AttachmentPreview } from './AttachmentPreview';
export type ChatAttachment = { id: string; originalName: string; mimeType: string };
export function ChatMessage({ role, content, attachments = [], onSaveMemory, savingMemory, canSaveMemory, onFork, onEdit }: { role: string; content: string; attachments?: ChatAttachment[]; onSaveMemory?: () => void; savingMemory?: boolean; canSaveMemory?: boolean; onFork?: () => void; onEdit?: () => void }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const copy = async () => {
    setCopyError(false);
    try { await copyChatText(content); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setCopied(false); setCopyError(true); }
  };
  return <div className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`group max-w-[90%] min-w-0 rounded-2xl px-4 py-3 text-sm leading-7 ${role === 'user' ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950' : 'border border-white/10 bg-[var(--ui-color-2c9cc2e2a2,#181818)] text-zinc-100'}`}>
    {!!attachments.length && <div className="mb-3 flex flex-wrap gap-2">{attachments.map(attachment => <AttachmentPreview key={attachment.id} attachment={attachment}/>)}</div>}
    {content ? <div className="ai-markdown break-words"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ children, href }) => <ChatLink href={href}>{children}</ChatLink> }}>{content}</ReactMarkdown></div> : <span data-ui-copy="copy-2253d7a5e01a">Thinking...</span>}
    {content && <button type="button" onClick={copy} aria-label={copied ? 'Copied' : role === 'user' ? 'Copy prompt' : 'Copy response'} className="chat-message-actions mt-2 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200">{copied ? <Check size={15}/> : <Copy size={15}/>}</button>}
    {copyError && <span role="status" className="ml-2 text-xs">Copy unavailable. Select the message to copy it manually.</span>}
    {onEdit && <button type="button" onClick={onEdit} className="chat-message-actions ml-2 rounded-lg px-2 py-1 text-xs hover:bg-black/10">Edit in new chat</button>}
    {onFork && <button type="button" onClick={onFork} className="chat-message-actions ml-2 rounded-lg px-2 py-1 text-xs hover:bg-black/10">Fork chat</button>}
    {role === 'assistant' && content && onSaveMemory && <button type="button" onClick={onSaveMemory} disabled={!canSaveMemory || savingMemory} title={!canSaveMemory ? 'Select a client to save this response to its memory' : 'Summarize and save this response to the selected client memory'} className="ml-2 mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-200 disabled:opacity-40"><Brain size={14}/>{savingMemory ? <span data-ui-copy="copy-f6562f7deea7">{"Saving..."}</span> : <span data-ui-copy="copy-c08d77a2bd96">{"Save to client memory"}</span>}</button>}
  </div></div>;
}
