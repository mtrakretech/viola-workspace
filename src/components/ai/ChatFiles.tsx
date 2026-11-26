import { useEffect, useState } from 'react';

export function ChatFiles({ conversationId, busy }: { conversationId: string; busy: boolean }) {
  const [files, setFiles] = useState<{ name: string }[]>([]);
  useEffect(() => {
    setFiles([]);
    if (busy) return;
    const controller = new AbortController();
    fetch('/api/conversations/' + encodeURIComponent(conversationId) + '/artifacts', { signal: controller.signal })
      .then(response => response.ok ? response.json() : { files: [] })
      .then(data => setFiles(data.files || []))
      .catch(() => {});
    return () => controller.abort();
  }, [conversationId, busy]);
  if (!files.length) return null;
  return <div className="flex flex-wrap gap-2" aria-label="Chat files">
    {files.map(file => <a key={file.name} download href={'/api/conversations/' + encodeURIComponent(conversationId) + '/artifacts?download=1&name=' + encodeURIComponent(file.name)}
      className="rounded-xl border border-white/15 px-3 py-2 text-sm text-amber-100">Download {file.name}</a>)}
  </div>;
}
