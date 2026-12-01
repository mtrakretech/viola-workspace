import { motion, useReducedMotion } from 'motion/react';
import { calendarRow } from './calendarMotion';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileCard } from './FileCard';
import { Download, Share2, X } from 'lucide-react';

export type PreviewAttachment = { id: string; originalName: string; mimeType: string; width?: number | null; height?: number | null; processing?: boolean; processingError?: boolean };
export function AttachmentPreview({ attachment, onRemove, downloadable = false }: { attachment: PreviewAttachment; onRemove?: () => void; downloadable?: boolean }) {
  const reduced = useReducedMotion();
  const isImage = attachment.mimeType.startsWith('image/');
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [shareError, setShareError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open || !dialog.current) return;
    const trigger = document.activeElement;
    dialog.current.showModal();
    const panel = dialog.current;
    return () => { panel.close(); if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus(); };
  }, [open]);
  const url = `/api/uploads/${encodeURIComponent(attachment.id)}`;
  const showStatus = failed || attachment.processing || attachment.processingError;
  const generated = downloadable && isImage;
  const share = async () => {
    setShareError('');
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Image unavailable.');
      const file = new File([await response.blob()], attachment.originalName, { type: attachment.mimeType });
      if (!navigator.canShare?.({ files: [file] })) { setShareError('Use Download image to save or share this image.'); return; }
      await navigator.share({ files: [file] });
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setShareError('Sharing unavailable. Use Download image.'); }
  };
  return (
    <motion.div layout {...(reduced ? {} : calendarRow)}
      className={`ai-attachment-preview relative min-w-0 max-w-full rounded-xl border border-current/15 bg-black/10 ${generated ? 'ai-generated-image' : ''}`}>
      {isImage && !failed && (
        <button type="button" onClick={() => setOpen(true)} aria-label="Open image"
          className="ai-image-open block overflow-hidden rounded-xl">
          <img src={url} alt={generated ? 'Generated image' : attachment.originalName} width={attachment.width || undefined} height={attachment.height || undefined} loading="lazy" decoding="async" onError={() => setFailed(true)}
            className="max-w-full bg-black/10 object-contain" />
        </button>
      )}
      {(!isImage || showStatus) && (
        <div className="flex min-w-0 items-center gap-2 px-2.5 py-1.5 text-xs">
          {!isImage && <FileCard name={attachment.originalName} url={url + '?download=1'} />}
          {failed && <span role="status" className="text-rose-400">Preview unavailable</span>}
          {attachment.processing && <span role="status" className="text-zinc-400">Processing…</span>}
          {attachment.processingError && <span role="status" className="text-rose-400">
            {isImage ? 'Text extraction failed. Image available.' : 'Text extraction failed. Remove and retry.'}
          </span>}
        </div>
      )}
      {generated && <div className="ai-image-actions">
        <a href={`${url}?download=1`} download={attachment.originalName} aria-label="Download image" title="Download image"><Download size={18}/></a>
        {typeof navigator !== 'undefined' && Boolean(navigator.share) && <button type="button" onClick={() => void share()} aria-label="Share image" title="Share image"><Share2 size={18}/></button>}
      </div>}
      {shareError && <p role="status" className="p-3 text-xs">{shareError}</p>}
      {onRemove && (
        <button type="button" aria-label={isImage ? 'Remove image' : 'Remove attachment'} onClick={onRemove}
          className="absolute -right-1 -top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-zinc-800 text-white shadow-sm ring-1 ring-white/20 hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">
          <X size={14} />
        </button>
      )}
      {open && createPortal(<dialog ref={dialog} className="ai-image-dialog" aria-label={attachment.originalName}
        onCancel={event => { event.preventDefault(); setOpen(false); }} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>
        <header><span>{attachment.originalName}</span><button type="button" onClick={() => setOpen(false)} aria-label="Close image"><X size={24} /></button></header>
        <img src={url} alt={attachment.originalName} />
        <a href={url + '?download=1'} download={attachment.originalName}>Download image</a>
      </dialog>, document.body)}
    </motion.div>
  );
}
