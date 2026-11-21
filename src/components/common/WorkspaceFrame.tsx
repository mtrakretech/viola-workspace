import { type IframeHTMLAttributes } from 'react';

/** Keep Safari's initial blank iframe canvas behind the workspace surface. */
export function WorkspaceFrame(props: IframeHTMLAttributes<HTMLIFrameElement>) {
  return <iframe {...props} style={{ ...props.style, colorScheme: 'dark', backgroundColor: '#0c0c0c' }} onLoad={event => {
    try {
      const doc = event.currentTarget.contentDocument;
      if (doc && event.currentTarget.closest('main')?.querySelector(':scope > .workspace-tool-header')) {doc.documentElement.dataset.workspaceToolHeader = 'true'; const style = doc.createElement('style'); style.textContent = 'html, body { background-color: #0c0c0c !important; color-scheme: dark; } body { padding-top: 48px !important; box-sizing: border-box; } body:has(.dashboard-sidebar) { padding-top: 140px !important; } html[data-workspace-tool-header] #app > .main-content > div:first-child { padding-top: 112px !important; }'; doc.head.appendChild(style); }
    } catch { /* Remote embeds keep their own layout. */ }
    props.onLoad?.(event);
  }} />;
}
