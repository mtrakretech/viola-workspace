import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
export function ChatDialog({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}) {
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;dialog.current?.showModal();return()=>{dialog.current?.close();previous?.focus();};},[]);
 return <dialog ref={dialog} className='chat-glass-dialog' aria-label={title} onCancel={e=>{e.preventDefault();onClose();}}><header><h2>{title}</h2><button type='button' aria-label='Close dialog' onClick={onClose}>×</button></header>{children}</dialog>;
}
