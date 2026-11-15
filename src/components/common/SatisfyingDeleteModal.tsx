import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, Trash2, X } from 'lucide-react';

export interface SatisfyingDeleteModalProps {
  isOpen: boolean;
  title?: string;
  description?: string;
  itemName?: string;
  onClose: () => void;
  onConfirmDelete: () => void | Promise<void>;
}

export const SatisfyingDeleteModal: React.FC<SatisfyingDeleteModalProps> = ({
  isOpen,
  title = 'Delete Item',
  description = 'Are you sure you want to permanently delete this item? This action cannot be undone.',
  itemName,
  onClose,
  onConfirmDelete,
}) => {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="satisfying-delete-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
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
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-[32px] bg-[var(--ui-color-20f17cf6c8,#151515)] border border-white/15 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.8)] text-white overflow-hidden"
          >
            {/* Ambient purple gradient lighting */}
            <div className="absolute -top-20 -right-20 w-44 h-44 bg-[var(--ui-color-38078b1381,#8a8a8a)]/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-44 h-44 bg-[var(--ui-color-5dc02463b1,#8e8e8e)]/15 rounded-full blur-3xl pointer-events-none" />

            {/* Header with Close */}
            <div className="flex items-center justify-between pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center">
                  <AlertCircle size={18} />
                </div>
                <h3 className="text-base font-bold text-white">{title}</h3>
              </div>

              <button
                type="button"
                onClick={onClose} disabled={deleting} aria-label="Close confirmation"
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Content Body */}
            <div className="my-3 space-y-2 text-left">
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
            <div className="grid grid-cols-2 gap-3 pt-4">
              <button type="button" disabled={deleting} onClick={onClose} className="min-h-11 rounded-full border border-white/15 bg-white/5 px-3 text-xs font-semibold text-zinc-200">Cancel</button>
              <button type="button" disabled={deleting} className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-rose-400/25 bg-rose-400/10 px-3 text-xs font-semibold text-rose-200" onClick={async () => {
                setDeleting(true);
                setError('');
                try { await onConfirmDelete(); onClose(); }
                catch { setError('Could not delete. Nothing was confirmed; try again.'); }
                finally { setDeleting(false); }
              }}><Trash2 size={16} />{deleting ? 'Deleting…' : 'Delete'}</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SatisfyingDeleteModal;
