import './satisfying-delete.css';
import { SatisfyingDeleteButton } from './SatisfyingDeleteButton';
import React, { useState, useEffect, useId, useRef } from 'react';
import { motion } from 'motion/react';
import { AlertCircle } from 'lucide-react';

export interface SatisfyingDeleteModalProps {
  isOpen: boolean;
  title?: string;
  description?: string;
  itemName?: string;
  confirmLabel?: string;
  onClose: () => void;
  onConfirmDelete: () => void | Promise<void>;
}

export const SatisfyingDeleteModal: React.FC<SatisfyingDeleteModalProps> = ({
  isOpen,
  title = 'Delete Item',
  description = 'Are you sure you want to permanently delete this item? This action cannot be undone.',
  itemName,
  confirmLabel = 'Delete',
  onClose,
  onConfirmDelete,
}) => {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (!isOpen) { setDeleting(false); setError(''); } }, [isOpen]);
  const titleId = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const active = useRef(false);
  useEffect(() => {
    active.current = isOpen;
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    return () => {
      active.current = false;
      if (previous?.isConnected) previous.focus();
    };
  }, [isOpen]);
  // Remove the overlay synchronously: an exit animation can leave an invisible
  // full-screen element intercepting clicks after an Inertia page update.
  return (
    <>
      {isOpen && (
        <motion.div
          key="satisfying-delete-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => {
            if (!deleting && e.target === e.currentTarget) {
              onClose();
            }
          }}
          className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
        >
          {/* Dialog Card */}
          <motion.div
            key="satisfying-delete-modal-card"
            initial={{ opacity: 0, scale: 0.9, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            role="alertdialog" aria-modal="true" aria-labelledby={titleId}
            onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); if (!deleting) onClose(); } }}
            className="workspace-delete-card relative w-full max-w-sm rounded-[32px] bg-[var(--ui-color-20f17cf6c8,#151515)] border border-white/15 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.8)] text-white overflow-hidden"
          >
            {/* Ambient purple gradient lighting */}
            <div className="absolute -top-20 -right-20 w-44 h-44 bg-[var(--ui-color-38078b1381,#8a8a8a)]/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-44 h-44 bg-[var(--ui-color-5dc02463b1,#8e8e8e)]/15 rounded-full blur-3xl pointer-events-none" />

            {/* Confirmation header */}
            <div className="workspace-delete-header flex items-center justify-between pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 shrink-0 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center">
                  <AlertCircle size={18} />
                </div>
                <h3 id={titleId} className="text-base font-bold text-white">{title}</h3>
              </div>
            </div>

            {/* Content Body */}
            <div className="workspace-delete-body my-3 space-y-2 text-left">
              {itemName && (
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-zinc-300 font-mono break-all">
                  <span className="text-zinc-500 block text-[10px] uppercase tracking-wider mb-0.5 font-sans" data-ui-copy="copy-5dee2f5f6320">
                    Selected Item:
                  </span><span data-ui-copy="copy-575e0ac704af">&ldquo;</span>{itemName}<span data-ui-copy="copy-de33f459d3a4">&rdquo;
                </span></div>
              )}
              <p className="text-xs text-zinc-400 leading-relaxed">{description}</p>
            </div>

            {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
            <div className="workspace-delete-actions grid grid-cols-2 gap-3 pt-4">
              <button type="button" ref={closeButton} disabled={deleting} onClick={onClose} className="min-h-11 rounded-full border border-white/15 bg-white/5 px-3 text-xs font-semibold text-zinc-200" data-ui-copy="copy-db4ba2573c89">Cancel</button>
              <SatisfyingDeleteButton label={confirmLabel} onBusyChange={setDeleting} onDelete={async () => {
                setError('');
                try { await onConfirmDelete(); if (active.current) onClose(); }
                catch (cause) {
                  if (active.current) setError(cause instanceof Error ? cause.message : 'Could not delete. Try again.');
                  throw cause;
                }
              }} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </>
  );
};

export default SatisfyingDeleteModal;
