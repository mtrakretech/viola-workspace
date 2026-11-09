import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, X } from 'lucide-react';
import { SatisfyingDeleteButton } from './SatisfyingDeleteButton';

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
            if (e.target === e.currentTarget) {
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
            className="relative w-full max-w-sm rounded-[32px] bg-[var(--ui-color-20f17cf6c8,#120D1D)] border border-white/15 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.8)] text-white overflow-hidden"
          >
            {/* Ambient purple gradient lighting */}
            <div className="absolute -top-20 -right-20 w-44 h-44 bg-[var(--ui-color-38078b1381,#7026ED)]/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-44 h-44 bg-[var(--ui-color-5dc02463b1,#9333EA)]/15 rounded-full blur-3xl pointer-events-none" />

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
                onClick={onClose}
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

            {/* Action Buttons: Cancel and the Satisfying Delete Button */}
            <div className="pt-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
               data-ui-copy="copy-db4ba2573c89">
                Cancel
              </button>

              <SatisfyingDeleteButton
                label="Delete"
                size="md"
                onDelete={async () => {
                  try {
                    await onConfirmDelete();
                  } finally {
                    onClose();
                  }
                }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SatisfyingDeleteModal;
