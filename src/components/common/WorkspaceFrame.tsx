import { useState, type IframeHTMLAttributes } from 'react';

/** Keep Safari's initial blank iframe canvas behind the workspace surface. */
export function WorkspaceFrame(props: IframeHTMLAttributes<HTMLIFrameElement>) {
  const [loadedSource, setLoadedSource] = useState<string | undefined>();
  const ready = loadedSource === props.src;
  return <iframe {...props} style={{ ...props.style, colorScheme: 'dark', backgroundColor: '#0c0c0c', visibility: ready ? 'visible' : 'hidden' }} onLoad={event => {
    try {
      const doc = event.currentTarget.contentDocument;
      if (doc && event.currentTarget.closest('main')?.querySelector(':scope > .workspace-tool-header')) doc.documentElement.dataset.workspaceToolHeader = 'true';
    } catch { /* Remote embeds keep their own layout. */ }
    props.onLoad?.(event);
    const source = props.src;
    requestAnimationFrame(() => requestAnimationFrame(() => setLoadedSource(source)));
  }} />;
}
