import { ReactNode, useState, useEffect } from 'react';
import { SatisfyingDeleteButton } from './SatisfyingDeleteButton';

interface ConfirmModalProps {
    isOpen: boolean;
    title: string;
    message: string | ReactNode;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel: () => void;
    type?: 'danger' | 'warning' | 'primary';
    isProcessing?: boolean;
}

export default function ConfirmModal({
    isOpen,
    title,
    message,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    onConfirm,
    onCancel,
    type = 'danger',
    isProcessing = false
}: ConfirmModalProps) {
    const [animating, setAnimating] = useState(false);
    useEffect(() => { if (!isOpen) setAnimating(false); }, [isOpen]);
    const busy = isProcessing || animating;
    if (!isOpen) return null;

    const getIcon = () => {
        switch (type) {
            case 'danger':
                return (
                    <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', color: "var(--ui-color-c36d4cdccd,#ef4444)", display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                    </div>
                );
            case 'warning':
                return (
                    <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(245, 158, 11, 0.1)', color: "var(--ui-color-251a7b8506,#f59e0b)", display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                    </div>
                );
            case 'primary':
            default:
                return (
                    <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(59, 130, 246, 0.1)', color: "var(--ui-color-b51de63d0e,#989898)", display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                    </div>
                );
        }
    };

    const getConfirmButtonClass = () => {
        switch (type) {
            case 'danger': return 'btn-danger';
            case 'warning': return 'btn-primary'; // Using primary for warning to imply caution but not destruction
            case 'primary': return 'btn-primary';
            default: return 'btn-primary';
        }
    };

    return (
        <div className="modal-backdrop" onClick={() => { if (!busy) onCancel(); }}>
            <div className="modal workspace-confirm-modal" role="alertdialog" aria-modal="true" onClick={e => e.stopPropagation()} style={{ maxWidth: '400px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 24px' }}>
                {getIcon()}
                <h3 className="modal-title" style={{ marginBottom: 8, fontSize: '20px' }}>{title}</h3>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '15px', lineHeight: 1.5, marginBottom: 24, padding: '0 12px' }}>
                    {message}
                </p>

                <div className="workspace-confirm-actions" style={{ maxWidth: 300, alignSelf: 'center' }}>
                    <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ borderRadius: 9999, height: 44, minHeight: 44 }}
                        onClick={() => { if (!busy) onCancel(); }}
                        disabled={busy}
                    >
                        {cancelText}
                    </button>
                    {type === 'danger' && /delete|remove/i.test(`${title} ${confirmText}`) ? (
                        <SatisfyingDeleteButton label={confirmText === 'Confirm' ? 'Delete' : confirmText} disabled={isProcessing} onBusyChange={setAnimating} onDelete={onConfirm} />
                    ) : (
                        <button type="button" className={`btn ${getConfirmButtonClass()}`} onClick={onConfirm} disabled={busy}>
                            {isProcessing ? 'Processing…' : confirmText}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
