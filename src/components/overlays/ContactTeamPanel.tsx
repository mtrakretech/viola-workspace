import React, { useEffect, useRef } from 'react';
import { Headset, MessageCircle, X } from 'lucide-react';

/** UI entry point only: employee messaging requires a separately connected service. */
export function ContactTeamPanel({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className="workspace-contact-panel" aria-labelledby="contact-team-title" onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
    <div className="workspace-contact-heading">
      <span className="workspace-contact-icon"><Headset size={26} aria-hidden="true" /></span>
      <div><h2 id="contact-team-title">Contact Viola</h2><p>Client & team chat</p></div>
      <button type="button" aria-label="Close contact" onClick={onClose} autoFocus><X size={22} /></button>
    </div>
    <div className="workspace-contact-empty">
      <MessageCircle size={38} aria-hidden="true" />
      <h3>Your direct line to the Viola team</h3>
      <p>Chat with Viola employees will be available here once messaging is connected.</p>
      <span>Chat is not connected yet</span>
    </div>
  </dialog>;
}
