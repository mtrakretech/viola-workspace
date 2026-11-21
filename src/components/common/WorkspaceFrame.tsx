import { useEffect, useRef, type IframeHTMLAttributes } from 'react';

/** Keep Safari's initial blank iframe canvas behind the workspace surface. */
export function WorkspaceFrame({ onBack, ...props }: IframeHTMLAttributes<HTMLIFrameElement> & { onBack?: () => void }) {
  const cleanup = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => cleanup.current?.(), []);
  return <iframe {...props} style={{ ...props.style, colorScheme: 'dark', background: onBack ? 'linear-gradient(145deg,#151515,#080808 48%,#000)' : '#0c0c0c' }} onLoad={event => {
    try {
      cleanup.current?.();
      const doc = event.currentTarget.contentDocument;
      if (doc?.body && onBack) {
          const heading = doc.createElement('header');
          heading.className = 'workspace-inline-tool-header';
          heading.style.cssText = 'display:flex;align-items:center;gap:12px;padding:88px 24px 20px;color:#f4f4f5;background:transparent;';
          const back = doc.createElement('button');
          back.type = 'button'; back.setAttribute('aria-label', 'Back to tools'); back.textContent = '←';
          back.style.cssText = 'width:42px;height:42px;flex:none;border:1px solid #ffffff26;border-radius:13px;background:#ffffff05;color:inherit;font-size:24px;cursor:pointer;';
          back.onclick = onBack;
          const title = doc.createElement('h1'); title.textContent = props.title || '';
          title.style.cssText = 'margin:0;font-size:20px;font-weight:700;';
          heading.append(back, title); doc.body.prepend(heading);
          const style = doc.createElement('style');
          style.textContent = '@media screen{html{background:linear-gradient(145deg,#151515,#080808 48%,#000) fixed!important;color-scheme:dark}body,#app,#app .main-content,.workspace-embedded-layout,.workspace-embedded-layout > .main-content > main.page-content{background:transparent!important}.workspace-embedded-layout > .main-content > main.page-content{padding-top:0!important}body{padding-top:0!important}#app > .main-content > div:first-child{padding-top:0!important}}@media(max-width:480px){.workspace-inline-tool-header{padding:88px 14px 16px!important}}@media print{.workspace-inline-tool-header{display:none!important}}';
          if (props.title === 'Bio Link') {
            style.textContent += '.dashboard{--dash-bg:#0e0e0e!important;--dash-card:#181818!important;--dash-ink:#f4f4f5!important;--dash-muted:#b8bbc4!important;background:transparent!important}.dashboard :is(.dashboard-sidebar,.dashboard-topbar){background:#151515!important}';
          }
          doc.head.append(style);
          cleanup.current = () => { heading.remove(); style.remove(); };
          props.onLoad?.(event);
          return;
      }
      if (doc && event.currentTarget.closest('main')?.querySelector(':scope > .workspace-tool-header')) {doc.documentElement.dataset.workspaceToolHeader = 'true'; const style = doc.createElement('style'); style.textContent = 'html, body { background-color: transparent !important; color-scheme: dark; } body { padding-top: 48px !important; box-sizing: border-box; } body:has(.dashboard-sidebar) { padding-top: 140px !important; } html[data-workspace-tool-header] #app > .main-content > div:first-child { padding-top: 112px !important; }'; doc.head.appendChild(style); const header = event.currentTarget.closest('main')?.querySelector<HTMLElement>(':scope > .workspace-tool-header'); const update = (scrollEvent?: Event) => { const target = scrollEvent?.target; if (header) header.hidden = (target instanceof doc.defaultView!.Element ? (target as Element).scrollTop : doc.scrollingElement?.scrollTop || 0) > 24; }; doc.addEventListener('scroll', update, true); cleanup.current = () => doc.removeEventListener('scroll', update, true); update(); }
    } catch { /* Remote embeds keep their own layout. */ }
    props.onLoad?.(event);
  }} />;
}
