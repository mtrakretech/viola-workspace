import React, { useState, useEffect, useRef } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { retryTransient } from '../../lib/retryTransient';
import { 
  InspirationItem
} from '../../types';
import { 
  X, 
  Upload, 
  Link as LinkIcon, 
  FileText, 
  Check
} from 'lucide-react';

interface InspirationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (item: InspirationItem) => Promise<boolean>;
  editingItem?: InspirationItem | null;
  defaultClientId?: string;
  defaultIndustryType?: string;
  teamBoard?: boolean;
  saveError?: string;
  currentUser: {
    id: string;
    displayName: string;
    username: string;
    avatar?: string;
    role?: any;
  };
}

export const InspirationFormModal: React.FC<InspirationFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingItem,
  defaultClientId = 'pl_restaurant',
  defaultIndustryType = 'restaurant_food',
  teamBoard = false,
  saveError = '',
  currentUser
}) => {
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState('');
  const uploadedFiles = useRef(new Map<File, string>());
  const [textValue, setTextValue] = useState('');
  const [title, setTitle] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [imageError, setImageError] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setImageError('');
    setSaveFailed(false);
    setPreviewError(false);
    setImageFile(null);
    setImageFiles([]);
    uploadedFiles.current.clear();
    if (editingItem) {
      setImageUrl(editingItem.images?.[0] || editingItem.imageUrl || '');
      setTextValue(editingItem.note || editingItem.sourceUrl || '');
      setTitle(editingItem.title || '');
    } else {
      setImageUrl('');
      setTextValue('');
      setTitle('');
    }
  }, [editingItem, isOpen]);

  useEffect(() => {
    if (!imageFile) return;
    const url = URL.createObjectURL(imageFile);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  if (!isOpen) return null;

  const isUrl = (val: string) => {
    const s = val.trim();
    return s.startsWith('http://') || s.startsWith('https://') || s.startsWith('www.');
  };

  const handleFilesUpload = (selection: File[]) => {
    setImageError('');
    setPreviewError(false);
    const files = editingItem ? selection.slice(0, 1) : selection;
    if (!files.length || saving) return;
    const invalid = files.find(file => !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type) || file.size > 200 * 1024 * 1024);
    if (invalid) { setImageError(invalid.name + ': choose a JPG, PNG, GIF or WebP image no larger than 200 MB.'); return; }
    uploadedFiles.current.clear();
    setImageFiles(files);
    setImageFile(files[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFilesUpload(Array.from(e.dataTransfer.files));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const linkOnly = !imageUrl.trim() && !imageFile && isUrl(textValue);
    if ((!imageUrl.trim() && !imageFile && !linkOnly) || saving) return;
    const normalizedUrl = imageUrl.trim().replace(/^www\./i, 'https://www.');
    if (!linkOnly && !imageFile && !/^data:image\/(?:jpeg|png|gif|webp);base64,/.test(imageUrl) && !imageUrl.startsWith('/clients-calendar/workspace/inspiration/images/')) {
      try { if (!['http:', 'https:'].includes(new URL(normalizedUrl).protocol)) throw new Error(); }
      catch { setImageError('Enter a valid image URL starting with https:// or http://.'); return; }
    }
    if (previewError) { setImageError('Image could not be loaded. Use a direct image link or upload the file instead.'); return; }

    const trimmedText = textValue.trim();
    const isLink = isUrl(trimmedText);

    const newItem: InspirationItem = {
      id: editingItem ? editingItem.id : `insp_${Date.now()}`,
      clientId: defaultClientId,
      clientName: 'Bite & Brew Bistro',
      industryType: defaultIndustryType,
      industryName: 'Restaurant',
      postLayout: 'single',
      title: title.trim() || (isLink ? 'Web Resource' : trimmedText ? trimmedText.slice(0, 30) : 'Inspiration'),
      note: trimmedText,
      sourceUrl: isLink ? trimmedText : undefined,
      images: normalizedUrl ? [normalizedUrl] : [],
      tags: editingItem?.tags || [],
      category: editingItem?.category || 'Main Dishes',
      author: {
        id: currentUser.id,
        name: currentUser.displayName,
        username: currentUser.username,
        avatar: currentUser.avatar,
        role: currentUser.role
      },
      createdAt: editingItem ? editingItem.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isPinned: editingItem?.isPinned ?? false,
      likeCount: editingItem?.likeCount ?? 0,
      viewerLiked: editingItem?.viewerLiked ?? false
    };

    setSaving(true);
    setImageError('');
    setSaveFailed(false);
    try {
      if (linkOnly) {
        setProgress('Fetching link cover…');
        newItem.sourceUrl = trimmedText.startsWith('www.') ? 'https://' + trimmedText : trimmedText;
        try {
          newItem.linkPreview = true;
          const preview = await retryTransient(() => workspaceRequest(teamBoard ? 'inspiration/preview?team=1' : 'inspiration/preview', { url: newItem.sourceUrl }), 2, true);
          if (preview.image) newItem.images = [preview.image];
        } catch { /* Restricted posts still save as a source-link card. */ }
      }
      if (imageFiles.length) {
        for (const [index, file] of imageFiles.entries()) {
          setProgress('Adding photo ' + (index + 1) + ' of ' + imageFiles.length + '…');
          try {
            let url = uploadedFiles.current.get(file);
            if (!url) {
              const data = new FormData();
              data.append('image', file);
              const uploaded = await retryTransient(() => workspaceRequest(teamBoard ? 'inspiration/images?team=1' : 'inspiration/images', data), 3, true);
              url = uploaded.url as string;
              uploadedFiles.current.set(file, url);
            }
            if (!await onSave({ ...newItem, id: editingItem?.id ?? 'insp_' + crypto.randomUUID(), images: [url] })) { setSaveFailed(true); throw new Error('Could not save ' + file.name + '.'); }
            uploadedFiles.current.delete(file);
          } catch (error) {
            const remaining = imageFiles.slice(index);
            setImageFiles(remaining);
            setImageFile(remaining[0]);
            setImageError(index + ' photo(s) added. ' + (error instanceof Error ? error.message : 'Upload failed.') + ' Retry to add the remaining ' + remaining.length + '.');
            return;
          }
        }
        setImageFiles([]);
        setImageFile(null);
        onClose();
      } else if (await onSave(newItem)) onClose();
      else setSaveFailed(true);
    } catch (error) { setImageError(error instanceof Error ? error.message : 'Could not upload the image.'); }
    finally { setSaving(false); setProgress(''); }
  };

  return (
    <div className="inspiration-form-backdrop fixed inset-0 z-[110] flex items-center justify-center px-6 sm:px-8 py-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        role="dialog" aria-modal="true" aria-labelledby="inspiration-image-title" className="inspiration-form-dialog w-full max-w-xs sm:max-w-sm rounded-3xl border shadow-2xl flex flex-col max-h-[calc(100dvh-32px)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
          <div>
            <h3 id="inspiration-image-title" className="font-display font-bold text-base text-white">
              {editingItem ? <span data-ui-copy="copy-20d33e44581f">{"Edit Image"}</span> : <span data-ui-copy="copy-ae0ef061258d">{"Add Image"}</span>}
            </h3>
          </div>
          <button
            onClick={onClose} disabled={saving} aria-label="Close image editor"
            className="w-8 h-8 rounded-full bg-zinc-800/80 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form id="inspiration-image-form" onSubmit={handleSubmit} onPaste={event => {
          const files = Array.from(event.clipboardData.items).filter(item => item.kind === 'file' && item.type.startsWith('image/')).map(item => item.getAsFile()).filter((file): file is File => Boolean(file));
          if (files.length) { event.preventDefault(); handleFilesUpload(files); }
        }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          <fieldset disabled={saving} className="contents">
          {imageError && <p role="alert" className="text-sm text-rose-300">{imageError}</p>}
          {saveFailed && <p role="alert" className="text-sm text-rose-300">{saveError || 'Could not save the image. Please try again.'}</p>}
          {/* 1. Image Section: Upload or URL */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-2" data-ui-copy="copy-980fda328f08">
              Image
            </label>
            <p className="text-xs text-zinc-400 mb-2">Choose, drop, or paste photos. Select multiple photos to add them together, or paste a direct image URL below.</p>

            {imageUrl && (imageFile || /^(https?:\/\/|data:image\/|\/clients-calendar\/)/i.test(imageUrl)) ? (
              <div className="relative w-full aspect-video sm:aspect-[16/9] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-700/60 mb-2.5">
                <img
                  key={imageUrl} src={imageUrl}
                  alt="Preview"
                  className="w-full h-full object-cover"
                  onLoad={() => setPreviewError(false)}
                  onError={() => setPreviewError(true)}
                />
                <button
                  type="button"
                  onClick={() => { setImageFiles([]); uploadedFiles.current.clear(); setImageFile(null); setImageUrl(''); setPreviewError(false); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                  className="absolute top-2 right-2 px-2.5 py-1 rounded-xl bg-black/70 hover:bg-black/90 text-xs font-medium text-white backdrop-blur-md border border-white/10 transition-colors"
                 data-ui-copy="copy-a414c14aa043">
                  Change
                </button>
              </div>
            ) : (
              <button type="button" aria-label="Choose image files"
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`w-full aspect-[2.5/1] rounded-2xl border-2 border-dashed flex items-center justify-center cursor-pointer transition-all p-4 text-center ${
                  isDragOver 
                    ? 'border-amber-500 bg-amber-500/10' 
                    : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/50 hover:bg-zinc-900'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-zinc-800 text-zinc-300 flex items-center justify-center">
                  <Upload size={18} />
                </div>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple={!editingItem}
              accept="image/jpeg,image/png,image/gif,image/webp"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFilesUpload(Array.from(e.target.files));
                }
              }}
            />

            {imageFiles.length > 0 && <div role="status" className="text-xs text-zinc-300 mb-2">
              <p>{imageFiles.length} photo{imageFiles.length === 1 ? '' : 's'} selected · each will be added as a separate card.</p>
              <ul className="max-h-24 overflow-auto">{imageFiles.map((file, index) => <li key={index} className="truncate">{file.name}</li>)}</ul>
            </div>}
            {/* Paste URL directly */}
            <div className="mt-2 flex items-center gap-2">
              <input
                type="text" inputMode="url" aria-label="Image URL"
                value={imageFile || imageUrl.startsWith('data:') ? '' : imageUrl}
                onChange={(e) => { setImageFiles([]); uploadedFiles.current.clear(); setImageFile(null); setImageUrl(e.target.value); setImageError(''); setPreviewError(false); }}
                onBlur={() => setImageUrl(value => value.trim().replace(/^www\./i, 'https://www.'))}
                placeholder="Or paste image URL (https://...)"
                className="min-w-0 flex-1 px-3.5 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500" data-ui-placeholder="copy-b1ea5f5a24e7"
              />
            </div>
            {previewError && <p role="status" className="mt-2 text-xs text-rose-300">Image could not be loaded. Use a direct image link or upload the file instead.</p>}
          </div>

          {/* 2. Text / Note / Link Input */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5" data-ui-copy="copy-5240cb9937bc">
              Note or Link
            </label>
            <div className="relative">
              <textarea
                rows={3} aria-label="Note or link" maxLength={2000}
                value={textValue}
                onChange={(e) => setTextValue(e.target.value)}
                placeholder="Add a note (e.g. Herb-crusted ribeye) or paste a link..."
                className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500" data-ui-placeholder="copy-8ef3ee08f0ba"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500">
                {isUrl(textValue) ? (
                  <LinkIcon size={14} className="text-amber-400" />
                ) : (
                  <FileText size={14} />
                )}
              </div>
            </div>
          </div>
          </fieldset>
        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-zinc-800/80 bg-zinc-950/40">
          <button
            type="button"
            onClick={onClose} disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
           data-ui-copy="copy-59cb21043d85">
            Cancel
          </button>
          <button
            type="submit" form="inspiration-image-form"
            disabled={(!imageUrl.trim() && !isUrl(textValue)) || saving}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:brightness-105 text-zinc-950 font-display font-bold text-xs shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
          >
            <Check size={14} />
            <span aria-live="polite">{saving ? progress || 'Saving…' : imageFiles.length > 1 ? 'Add ' + imageFiles.length + ' Photos' : editingItem ? 'Save Changes' : 'Add Image'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
