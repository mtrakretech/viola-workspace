import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import SatisfyingDeleteButton from '../components/common/SatisfyingDeleteButton';

/** Native dialog supplies focus trapping, inert background, Escape, focus restoration. */
export function confirmDelete(message: string): Promise<boolean> {
 return new Promise(resolve => {
  const previous = document.activeElement as HTMLElement | null;
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Confirm deletion');
  dialog.style.cssText='position:fixed;inset:0;margin:auto;padding:0;border:1px solid #ffffff30;border-radius:24px;color:#eee;background:linear-gradient(135deg,#28282bec,#111114f5);backdrop-filter:blur(28px);box-shadow:0 24px 100px #0009;width:min(420px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;font:14px/1.6 system-ui';
  const style=document.createElement('style');style.textContent='dialog.viola-delete-confirm::backdrop{background:#0008;backdrop-filter:blur(8px)} .viola-delete-confirm button:focus-visible{outline:2px solid #f4e8be;outline-offset:3px}';
  dialog.className='viola-delete-confirm';
  const content=document.createElement('div');content.style.cssText='padding:28px';
  const title=document.createElement('h2');title.textContent='Confirm deletion';title.style.cssText='margin:0 0 12px;font-size:20px;letter-spacing:-.5px';
  const text=document.createElement('p');text.textContent=message;text.style.cssText='margin:0 0 24px;color:#bcbcc4;overflow-wrap:anywhere';
  const actions=document.createElement('div');actions.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px';
  const cancel=document.createElement('button');cancel.textContent='Cancel';cancel.autofocus=true;
  cancel.type='button';
  actions.className='workspace-delete-actions';
  const mount=document.createElement('div');
  const root=createRoot(mount);
  let busy=false;
  const finish=(value:boolean)=>{
    dialog.close();
    dialog.remove();
    style.remove();
    queueMicrotask(() => root.unmount());
    previous?.focus();
    resolve(value);
  };
  cancel.onclick=()=>{if(!busy)finish(false);};
  dialog.oncancel=event=>{event.preventDefault();if(!busy)finish(false);};
  root.render(createElement(SatisfyingDeleteButton,{
    onBusyChange: value=>{busy=value;cancel.disabled=value;},
    onDelete:()=>finish(true),
  }));
  dialog.onclick=event=>{if(!busy && event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)finish(false);}};
  actions.append(cancel,mount);content.append(title,text,actions);dialog.append(content);document.head.append(style);document.body.append(dialog);dialog.showModal();
 });
}
