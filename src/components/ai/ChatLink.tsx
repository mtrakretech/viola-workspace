import { useState, type ReactNode } from 'react';
import { chatLink } from '../../lib/chat-link';

export function ChatLink({ href, children }: { href?: string; children: ReactNode }) {
  const [playing, setPlaying] = useState<string | null>(null);
  if (href && /^\/api\/conversations\/[^/?#]+\/artifacts\?/.test(href)) {
    const query = new URLSearchParams(href.slice(href.indexOf('?') + 1));
    if (query.get('download') === '1' && query.has('name')) {
      return <a href={href} download={query.get('name') || undefined} className="underline">{children}</a>;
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
