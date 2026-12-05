import { useEffect, useState } from 'react';
import { FileCard } from './FileCard';

import type { PdfFile } from './PdfPreview';

export function ChatFiles({ conversationId, busy, linkedContent = '', onPreview }: { conversationId: string; busy: boolean; linkedContent?: string; onPreview?: (file: PdfFile) => void }) {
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
  const unlinkedFiles = files.filter(file => !linkedContent.includes('/api/conversations/' + encodeURIComponent(conversationId) + '/artifacts?download=1&name=' + encodeURIComponent(file.name)));
  if (!unlinkedFiles.length) return null;
  return <div className="flex flex-wrap gap-2" aria-label="Chat files">
    {unlinkedFiles.map(file => <FileCard key={file.name} name={file.name} onPreview={onPreview} url={'/api/conversations/' + encodeURIComponent(conversationId) + '/artifacts?download=1&name=' + encodeURIComponent(file.name)} />)}
  </div>;
}
