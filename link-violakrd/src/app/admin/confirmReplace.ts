/** Native dialog supplies focus trapping, inert background, Escape, focus restoration. */
export function confirmReplace(message: string, detail?: string, action = 'Replace profile'): Promise<boolean> {
 const heading = detail ? message : 'Replace profile?';
 const body = detail ?? message;
 return new Promise(resolve => {
  const previous = document.activeElement as HTMLElement | null;
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', heading);
  dialog.style.cssText='position:fixed;inset:0;margin:auto;padding:0;border:1px solid #ffffff30;border-radius:24px;color:#eee;background:linear-gradient(135deg,#28282bec,#111114f5);backdrop-filter:blur(28px);box-shadow:0 24px 100px #0009;width:min(420px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;font:14px/1.6 system-ui';
  const style=document.createElement('style');style.textContent='dialog.viola-delete-confirm::backdrop{background:#0008;backdrop-filter:blur(8px)} .viola-delete-confirm button:focus-visible{outline:2px solid #f4e8be;outline-offset:3px}';
  dialog.className='viola-delete-confirm';
  const content=document.createElement('div');content.style.cssText='padding:28px';
  const title=document.createElement('h2');title.textContent=heading;title.style.cssText='margin:0 0 12px;font-size:20px;letter-spacing:-.5px';
  const text=document.createElement('p');text.textContent=body;text.style.cssText='margin:0 0 24px;color:#bcbcc4;overflow-wrap:anywhere';
  const actions=document.createElement('div');actions.style.cssText='display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap';
  const cancel=document.createElement('button');cancel.textContent='Cancel';cancel.autofocus=true;
  const remove=document.createElement('button');remove.textContent=action;
  for(const button of [cancel,remove]){button.type='button';button.style.cssText='font:inherit;cursor:pointer;min-height:44px;padding:10px 20px;border-radius:14px;border:1px solid #ffffff24;background:#ffffff08;color:#eee';}
  remove.style.cssText+=';background:#b72f4a33;color:#ffb3c0;border-color:#ff667744';
  const finish=(value:boolean)=>{dialog.close();dialog.remove();style.remove();previous?.focus();resolve(value);};
  cancel.onclick=()=>finish(false);remove.onclick=()=>finish(true);dialog.oncancel=event=>{event.preventDefault();finish(false);};
  dialog.onclick=event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)finish(false);}};
  actions.append(cancel,remove);content.append(title,text,actions);dialog.append(content);document.head.append(style);document.body.append(dialog);dialog.showModal();
 });
}
