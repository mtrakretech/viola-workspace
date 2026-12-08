import React, { useState, useRef, useEffect } from 'react';
import { InspirationItem } from '../../types';
import { inspirationThumbnail } from './inspirationThumbnail';
import { inspirationPlatform } from './inspirationPlatform';
import { acquireImageSlot } from '../../lib/imageQueue';
import { SatisfyingDeleteModal } from '../common/SatisfyingDeleteModal';
import { 
  ExternalLink, 
  Instagram,
  Facebook,
  Trash2, 
  Edit2, 
  Check, 
  X, 
  Maximize2,
  Link as LinkIcon,
  FileText
} from 'lucide-react';

interface InspirationCardProps {
  item: InspirationItem;
  canEdit?: boolean;
  canDelete?: boolean;
  canPin?: boolean;
  onSelect?: (item: InspirationItem) => void;
  onEdit?: (item: InspirationItem) => void;
  onDelete?: (itemId: string) => Promise<boolean>;
  onTogglePin?: (itemId: string) => void;
  onToggleLike?: (itemId: string) => void;
  onTagClick?: (tag: string) => void;
  onUpdateNote?: (itemId: string, newNote: string, field?: 'note' | 'link') => Promise<boolean>;
}

function linkHost(value: string): string {
  try { return new URL(value.includes('://') ? value : 'https://' + value).hostname.replace(/^www\./i, ''); } catch { return 'Saved link'; }
}

function PlatformIcon({ name }: { name?: string }) {
  if (name === 'Instagram') return <Instagram size={18} />;
  if (name === 'Facebook') return <Facebook size={18} />;
  if (name === 'TikTok') return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M16 2h-4v14a3 3 0 1 1-3-3v-4a7 7 0 1 0 7 7V9a10 10 0 0 0 6 2V7a6 6 0 0 1-6-5Z" /></svg>;
  if (name === 'Pinterest') return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.6 19.3c0-.8 0-1.8.2-2.7l1.3-5.5s-.3-.6-.3-1.5c0-1.4.8-2.5 1.8-2.5.9 0 1.3.7 1.3 1.5 0 .9-.6 2.2-.9 3.4-.2 1 .5 1.8 1.5 1.8 1.8 0 3-2.3 3-5 0-2.1-1.4-3.7-4-3.7-3 0-4.9 2.2-4.9 4.7 0 .8.2 1.4.6 1.9l.2.6-.3 1c-.1.4-.4.5-.8.3-1.4-.6-2-2.2-2-4 0-3 2.5-6.6 7.5-6.6 4 0 6.6 2.9 6.6 6 0 4.2-2.3 7.4-5.7 7.4-1.1 0-2.2-.6-2.6-1.3l-.7 2.8c-.3 1-.8 2-1.2 2.7A10 10 0 1 0 12 2Z" /></svg>;
  if (name === 'X') return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-6.8 7.8L23.2 22H17l-4.9-7.4L5.6 22H2.4l8.2-9.4L2.8 2h6.4l4.4 6.8L18.9 2Zm-1.1 18h1.7L8.3 3.9H6.5L17.8 20Z" /></svg>;
  return <LinkIcon size={18} />;
}

const MAX_IMAGE_RETRIES = 5;

/** Loads only when near the screen and only a few at a time (see imageQueue). */
function QueuedImage({ src, alt, className, onLoad, onError }: { src: string; alt: string; className?: string; onLoad?: () => void; onError?: () => void }) {
  const ref = useRef<HTMLImageElement>(null);
  const release = useRef<(() => void) | null>(null);
  const [loadSrc, setLoadSrc] = useState<string>();
  useEffect(() => {
    setLoadSrc(undefined);
    let cancelled = false;
    const start = () => { void acquireImageSlot().then(done => { if (cancelled) { done(); return; } release.current = done; setLoadSrc(src); }); };
    const holder = ref.current?.parentElement;
    let observer: IntersectionObserver | undefined;
    if (holder && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); start(); } }, { rootMargin: '300px' });
      observer.observe(holder);
    } else start();
    return () => { cancelled = true; observer?.disconnect(); release.current?.(); release.current = null; };
  }, [src]);
  const finish = () => { release.current?.(); release.current = null; };
  return <img ref={ref} src={loadSrc} alt={alt} className={className} decoding="async" onLoad={() => { finish(); onLoad?.(); }} onError={() => { finish(); onError?.(); }} />;
}

export const InspirationCard: React.FC<InspirationCardProps> = ({
  item,
  canDelete = true,
  onSelect,
  onDelete,
  onUpdateNote,
}) => {
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isEditingLink, setIsEditingLink] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [linkText, setLinkText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [noteSaving, setNoteSaving] = useState(false);
  const notePending = useRef(false);
  const [imageAttempt, setImageAttempt] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => { setImageAttempt(0); setImageFailed(false); }, [item.images?.[0]]);
  useEffect(() => {
    if (!imageFailed || imageAttempt >= MAX_IMAGE_RETRIES) return;
    const timer = window.setTimeout(() => { setImageFailed(false); setImageAttempt(value => value + 1); }, Math.min(8000, 1000 * 2 ** imageAttempt));
    return () => window.clearTimeout(timer);
  }, [imageFailed, imageAttempt]);

  const isUrlText = (text: string) => {
    const clean = (text || '').trim();
    return clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('www.');
  };
  // Older posts stored the link in the note, so a note that is only a link counts as the link.
  const linkUrl = (item.sourceUrl || (isUrlText(item.note || '') ? item.note : '') || '').trim();
  const noteOnly = (item.note && item.note.trim() !== linkUrl ? item.note : '').trim();
  useEffect(() => {
    setNoteText(noteOnly);
    setLinkText(linkUrl);
  }, [noteOnly, linkUrl]);

  useEffect(() => {
    if ((isEditingNote || isEditingLink) && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditingNote, isEditingLink]);

  const imageUrl = (item.images && item.images.length > 0)
    ? item.images[0]
    : item.imageUrl || '';

  const hasContent = noteOnly.length > 0;
  const isLink = linkUrl.length > 0;
  const platform = isLink ? inspirationPlatform(linkUrl) : null;
  const linkLabel = platform?.name ?? (isLink ? linkHost(linkUrl) : '');
  // A post saved from Instagram, TikTok, etc. opens its source; uploaded photos keep the large preview.
  const opensSource = Boolean(platform) && (Boolean(item.linkPreview) || !imageUrl.startsWith('/clients-calendar/workspace/inspiration/images/'));
  const openSource = () => { window.open(getHref(linkUrl), '_blank', 'noopener,noreferrer'); };
  const selectCard = () => { if (opensSource) openSource(); else onSelect?.(item); };

  const getHref = (url: string) => {
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `https://${url}`;
  };

  const handleSave = async (field: 'note' | 'link') => {
    if (notePending.current) return;
    notePending.current = true;
    setNoteSaving(true);
    try {
      const text = (field === 'link' ? linkText : noteText).trim();
      if (field === 'link' && text && !isUrlText(text)) return;
      if (onUpdateNote && await onUpdateNote(item.id, text, field)) { setIsEditingNote(false); setIsEditingLink(false); }
    }
    finally { notePending.current = false; setNoteSaving(false); }
  };
  const handleSaveNote = () => handleSave(isEditingLink ? 'link' : 'note');

  const cancelEdit = () => { setIsEditingNote(false); setIsEditingLink(false); setNoteText(noteOnly); setLinkText(linkUrl); };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveNote();
    } else if (e.key === 'Escape') {
      cancelEdit();
    }
  };

  const editor = (value: string, setValue: (v: string) => void, label: string, placeholder: string) => (
    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-amber-500/70 shadow-sm">
      <input
        ref={inputRef}
        type="text" aria-label={label} maxLength={2000} disabled={noteSaving}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none"
      />
      <button disabled={noteSaving} onClick={(e) => { e.preventDefault(); handleSaveNote(); }} className="p-1 rounded-md text-emerald-400 hover:bg-emerald-500/20 transition-colors" title="Save" aria-label="Save"><Check size={13} /></button>
      <button disabled={noteSaving} onClick={(e) => { e.preventDefault(); cancelEdit(); }} className="p-1 rounded-md text-zinc-400 hover:bg-zinc-800 transition-colors" title="Cancel" aria-label="Cancel"><X size={13} /></button>
    </div>
  );

  return (
    <div className="group inspiration-item-card flex flex-col w-full">
      <div className="inspiration-item-author flex items-center gap-2 mb-2 min-w-0" aria-label={`Uploaded by ${item.author?.name || 'Unknown'}`}>
        {item.author?.avatar ? <img src={item.author.avatar} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" /> : <span aria-hidden="true" className="w-7 h-7 rounded-full bg-zinc-800 text-zinc-200 flex items-center justify-center text-xs font-bold shrink-0">{(item.author?.name || '?').charAt(0).toUpperCase()}</span>}
        <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 truncate">{item.author?.name || 'Unknown'}</span>
      </div>
      {/* 1. Main Image Container (Rounded-2xl, minimalist, faithful to reference) */}
      <div 
        role="button" tabIndex={0} aria-label={opensSource ? 'Open the original ' + platform?.name + ' post' : 'Open ' + (item.title || 'inspiration') + ' image'} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {event.preventDefault();selectCard();} }} onClick={selectCard}
        className="inspiration-item-image relative w-full aspect-square rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800/80 cursor-pointer shadow-sm hover:shadow-md transition-all duration-200"
      >
        {imageUrl ? <QueuedImage
          src={inspirationThumbnail(imageUrl) + (imageAttempt ? (inspirationThumbnail(imageUrl).includes('?') ? '&' : '?') + 'preview_retry=' + imageAttempt : '')}
          onError={() => setImageFailed(true)} onLoad={() => setImageFailed(false)}
          alt={item.title || 'Inspiration'}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
        /> : <a className="inspiration-link-cover" data-platform={platform?.name} href={getHref(linkUrl)} target="_blank" rel="noopener noreferrer" onClick={event => event.stopPropagation()}>
          <ExternalLink size={32} /><strong>{platform?.name || 'Saved link'}</strong>
          <span>Open original post</span><small>Cover unavailable from this source</small>
        </a>}
        {imageFailed && <div className="inspiration-preview-error" role="status">
          <span>{imageAttempt < MAX_IMAGE_RETRIES ? 'Retrying preview…' : 'Preview could not load'}</span>
          {imageAttempt >= MAX_IMAGE_RETRIES && <button type="button" onClick={event => { event.stopPropagation(); setImageAttempt(0); setImageFailed(false); }}>Retry preview</button>}
        </div>}

        {/* Subtle hover overlay with quick actions */}
        <div className="inspiration-item-actions absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-start justify-between p-2">
          {/* Right: Delete button */}
          {canDelete && onDelete && (
            <button
              disabled={noteSaving} onClick={(e) => {
                e.stopPropagation();
                setShowDeleteModal(true);
              }}
              title="Delete item"
              aria-label={`Delete ${item.title || 'inspiration'}`}
              className="inspiration-item-action inspiration-item-delete w-10 h-10 rounded-full flex items-center justify-center transition-colors backdrop-blur-sm" data-ui-title="copy-e680f66a48fe"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
      {/* 2. Link row (when a link was saved) and the note box */}
      {(isLink || isEditingLink) && <div className="inspiration-item-note is-link mt-2 w-full">
        {isEditingLink ? editor(linkText, setLinkText, 'Edit inspiration link', 'Link') : (
          <div className="inspiration-link-row" data-platform={platform?.name ?? 'Link'}>
            <button type="button" className="inspiration-link-edit" onClick={() => setIsEditingLink(true)} aria-label={'Edit ' + linkLabel + ' link'} title="Tap to edit the link">
              <span className="inspiration-platform-icon" aria-hidden="true"><PlatformIcon name={platform?.name} /></span>
              <span className="inspiration-link-label">{linkLabel}</span>
            </button>
            <a className="inspiration-link-open" href={getHref(linkUrl)} target="_blank" rel="noopener noreferrer" aria-label={platform ? 'Open on ' + platform.name : 'Open link'} title={platform ? 'Open on ' + platform.name : 'Open link'}>
              <ExternalLink size={16} />
            </a>
          </div>
        )}
      </div>}
      <div className="inspiration-item-note mt-2 w-full">
        {isEditingNote ? editor(noteText, setNoteText, 'Edit inspiration note', 'Note') : (
          <div
            onClick={() => setIsEditingNote(true)}
            className={'flex items-center justify-between px-3 py-2 rounded-xl border text-xs cursor-pointer transition-all duration-150 min-h-[44px] ' + (hasContent
              ? 'bg-zinc-900/90 hover:bg-zinc-800/90 border-zinc-800 text-zinc-200'
              : 'bg-zinc-900/40 hover:bg-zinc-900/80 border-zinc-800/60 text-zinc-500 hover:text-zinc-300')}
          >
            <span className="truncate">
              {hasContent ? noteOnly : <span data-ui-copy="copy-7ebd4877b605">{"Add a note..."}</span>}
            </span>
          </div>
        )}
      </div>

      {/* Satisfying Delete Modal */}
      {canDelete && onDelete && (
        <SatisfyingDeleteModal
          isOpen={showDeleteModal}
          title="Delete Inspiration"
          itemName={item.title || item.note || 'Inspiration post'}
          description="Are you sure you want to delete this inspiration from your moodboard? This action cannot be undone."
          onClose={() => setShowDeleteModal(false)}
          onConfirmDelete={async () => {
            if (!await onDelete(item.id)) throw new Error('Could not delete the inspiration. Please try again.');
          }} data-ui-title="copy-9f06209752b5"
        />
      )}
    </div>
  );
};
