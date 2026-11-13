export function chatLink(href?: string) {
  if (!href) return null;
  try {
    const url = new URL(href);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    const host = url.hostname;
    const segments = url.pathname.split('/');
    const id = host === 'youtu.be' ? segments[1]
      : ['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)
        ? url.pathname === '/watch' ? url.searchParams.get('v')
          : ['shorts', 'live', 'embed'].includes(segments[1]) ? segments[2] : null
        : null;
    return { host, video: id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null };
  } catch { return null; }
}
