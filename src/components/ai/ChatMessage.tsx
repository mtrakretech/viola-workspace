import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Brain, Check, Copy } from 'lucide-react';
import { AttachmentPreview } from './AttachmentPreview';
export type ChatAttachment = { id: string; originalName: string; mimeType: string };
export function ChatMessage({ role, content, attachments = [], onSaveMemory, savingMemory, canSaveMemory }: { role: string; content: string; attachments?: ChatAttachment[]; onSaveMemory?: () => void; savingMemory?: boolean; canSaveMemory?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } };
  return <div className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`group max-w-[90%] min-w-0 rounded-2xl px-4 py-3 text-sm leading-7 ${role === 'user' ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950' : 'border border-white/10 bg-[var(--ui-color-2c9cc2e2a2,#15151b)] text-zinc-100'}`}>
    {!!attachments.length && <div className="mb-3 flex flex-wrap gap-2">{attachments.map(attachment => <AttachmentPreview key={attachment.id} attachment={attachment}/>)}</div>}
    {content ? <div className="ai-markdown break-words"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{content}</ReactMarkdown></div> : <span data-ui-copy="copy-2253d7a5e01a">Thinking...</span>}
    {role === 'assistant' && content && <button type="button" onClick={copy} aria-label={copied ? 'Copied response' : 'Copy response'} className="mt-2 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200">{copied ? <Check size={15}/> : <Copy size={15}/>}</button>}
    {role === 'assistant' && content && onSaveMemory && <button type="button" onClick={onSaveMemory} disabled={!canSaveMemory || savingMemory} title={!canSaveMemory ? 'Select a client to save this response to its memory' : 'Summarize and save this response to the selected client memory'} className="ml-2 mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-200 disabled:opacity-40"><Brain size={14}/>{savingMemory ? <span data-ui-copy="copy-f6562f7deea7">{"Saving..."}</span> : <span data-ui-copy="copy-c08d77a2bd96">{"Save to client memory"}</span>}</button>}
  </div></div>;
}
