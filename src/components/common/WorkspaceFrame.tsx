import { useEffect, useRef, type IframeHTMLAttributes } from 'react';

/** Keep Safari's initial blank iframe canvas behind the workspace surface. */
export function WorkspaceFrame(props: IframeHTMLAttributes<HTMLIFrameElement>) {
  const cleanup = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => cleanup.current?.(), []);
  return <iframe {...props} style={{ ...props.style, colorScheme: 'dark', backgroundColor: '#0c0c0c' }} onLoad={event => {
    try {
      cleanup.current?.();
      const doc = event.currentTarget.contentDocument;
      if (doc && event.currentTarget.closest('main')?.querySelector(':scope > .workspace-tool-header')) {doc.documentElement.dataset.workspaceToolHeader = 'true'; const style = doc.createElement('style'); style.textContent = 'html, body { background-color: transparent !important; color-scheme: dark; } body { padding-top: 48px !important; box-sizing: border-box; } body:has(.dashboard-sidebar) { padding-top: 140px !important; } html[data-workspace-tool-header] #app > .main-content > div:first-child { padding-top: 112px !important; }'; doc.head.appendChild(style); const header = event.currentTarget.closest('main')?.querySelector<HTMLElement>(':scope > .workspace-tool-header'); const update = (scrollEvent?: Event) => { const target = scrollEvent?.target; if (header) header.hidden = (target instanceof doc.defaultView!.Element ? (target as Element).scrollTop : doc.scrollingElement?.scrollTop || 0) > 24; }; doc.addEventListener('scroll', update, true); cleanup.current = () => doc.removeEventListener('scroll', update, true); update(); }
    } catch { /* Remote embeds keep their own layout. */ }
    props.onLoad?.(event);
  }} />;
}
