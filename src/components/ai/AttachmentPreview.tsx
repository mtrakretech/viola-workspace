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
  const showStatus = failed || attachment.processing || attachment.processingError;
  return (
    <motion.div layout {...(reduced ? {} : calendarRow)}
      className="ai-attachment-preview relative min-w-0 max-w-full rounded-xl border border-current/15 bg-black/10">
      {isImage && !failed && (
        <a href={url} target="_blank" rel="noreferrer" aria-label="Open image"
          className="block overflow-hidden rounded-xl">
          <img src={url} alt="Attached image" loading="lazy" onError={() => setFailed(true)}
            className="h-16 w-16 max-w-full bg-black/10 object-contain" />
        </a>
      )}
      {(!isImage || showStatus) && (
        <div className="flex min-w-0 items-center gap-2 px-2.5 py-1.5 text-xs">
          {!isImage && <><FileText size={14} className="shrink-0" />
            <a href={url} target="_blank" rel="noreferrer" className="min-w-0 truncate underline">
              {attachment.originalName}
            </a></>}
          {failed && <span role="status" className="text-rose-400">Preview unavailable</span>}
          {attachment.processing && <span role="status" className="text-zinc-400">Processing…</span>}
          {attachment.processingError && <span role="status" className="text-rose-400">
            {isImage ? 'Text extraction failed. Image available.' : 'Text extraction failed. Remove and retry.'}
          </span>}
        </div>
      )}
      {onRemove && (
        <button type="button" aria-label={isImage ? 'Remove image' : 'Remove attachment'} onClick={onRemove}
          className="absolute -right-1 -top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-zinc-800 text-white shadow-sm ring-1 ring-white/20 hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">
          <X size={14} />
        </button>
      )}
    </motion.div>
  );
}
