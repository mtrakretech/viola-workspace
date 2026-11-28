import { motion, useReducedMotion } from 'motion/react';
import { calendarRow } from './calendarMotion';
import React, { useState } from 'react';
import { FileText, X } from 'lucide-react';

export type PreviewAttachment = { id: string; originalName: string; mimeType: string; processing?: boolean; processingError?: boolean };
export function AttachmentPreview({ attachment, onRemove }: { attachment: PreviewAttachment; onRemove?: () => void }) {
  const reduced = useReducedMotion();
  const isImage = attachment.mimeType.startsWith('image/');
  const [failed, setFailed] = useState(false);
  const url = `/api/uploads/${encodeURIComponent(attachment.id)}`;
  return <motion.div layout {...(reduced ? {} : calendarRow)} className="ai-attachment-preview relative min-w-0 max-w-full overflow-hidden rounded-xl border border-current/15 bg-black/10">
    {attachment.mimeType.startsWith('image/') && !failed ? <a href={url} target="_blank" rel="noreferrer" aria-label={`Open ${attachment.originalName}`} className="block"><img src={url} alt={attachment.originalName} loading="lazy" onError={() => setFailed(true)} className="h-14 w-14 max-w-full bg-black/10 object-cover" /></a> : null}
    <div className="flex min-w-0 items-center gap-2 px-2.5 py-1.5 text-xs">{!isImage && <FileText size={14} className="shrink-0"/>}<a href={url} target="_blank" rel="noreferrer" className="min-w-0 truncate underline" aria-label={isImage ? "Open image" : "Open attachment"}>{isImage ? null : attachment.originalName}</a>{failed && <span className="shrink-0 text-rose-400" data-ui-copy="copy-3ab457690739">Preview unavailable</span>}{attachment.processing && <span role="status" className="shrink-0 text-zinc-400" data-ui-copy="copy-0dbad6ce5580">Processing…</span>}{attachment.processingError && <span role="status" className="text-rose-400"><span data-ui-copy="copy-0240d9ee5084">Text extraction failed</span>{attachment.mimeType.startsWith('image/') ? <span data-ui-copy="copy-6540af5dbea9">{"; image is still available"}</span> : <span data-ui-copy="copy-99c12ce7928d">{"; remove and retry"}</span>}</span>}{onRemove && <button type="button" aria-label={`Remove ${attachment.originalName}`} onClick={onRemove} className="ml-auto shrink-0 rounded p-1 hover:bg-white/10"><X size={14}/></button>}</div>
  </motion.div>;
}
