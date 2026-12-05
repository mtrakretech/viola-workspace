import { useState, type ReactNode } from 'react';
import { chatLink } from '../../lib/chat-link';
import { FileCard } from './FileCard';

import type { PdfFile } from './PdfPreview';

export function ChatLink({ href, children, onPreview }: { href?: string; children: ReactNode; onPreview?: (file: PdfFile) => void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  if (href && /^\/api\/conversations\/[^/?#]+\/artifacts\?/.test(href)) {
    const query = new URLSearchParams(href.slice(href.indexOf('?') + 1));
    if (query.get('download') === '1' && query.has('name')) {
      return <FileCard name={query.get('name')!} url={href} onPreview={onPreview} />;
    }
  }
  const link = chatLink(href);
  if (!link) return <>{children}</>;
  return <span className="chat-link-card">
    <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
    <small className="ml-2 text-zinc-400">{link.host}</small>
    {link.video && (playing === href
      ? <iframe className="mt-2 block aspect-video w-full rounded-lg" title="YouTube video" src={'https://www.youtube-nocookie.com/embed/' + link.video} sandbox="allow-scripts allow-same-origin allow-presentation" allowFullScreen />
      : <button type="button" className="ml-2 rounded-lg border border-current px-2 text-xs" onClick={() => setPlaying(href ?? null)}>Load YouTube video</button>)}
  </span>;
}
