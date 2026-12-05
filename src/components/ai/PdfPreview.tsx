import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

export type PdfFile = { name: string; url: string };

export function PdfPreview({ file, onClose }: { file: PdfFile; onClose: () => void }) {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = '';
    fetch(file.url, { signal: controller.signal })
      .then(async response => {
        if (!response.ok || !response.headers.get('content-type')?.startsWith('application/pdf')) {
          throw new Error('This PDF could not be rendered. Try generating it again.');
        }
        const pdf = await response.blob();
        if (await pdf.slice(0, 5).text() !== '%PDF-') throw new Error('The returned file is not a PDF.');
        if (!controller.signal.aborted) setPreview(objectUrl = URL.createObjectURL(pdf));
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.url]);

  return <aside className="ai-pdf-preview" aria-label="PDF preview">
    <header><strong title={file.name}>{file.name}</strong>
      <a aria-label="Download PDF" href={file.url} download={file.name}><Download size={19} /></a>
      <button type="button" aria-label="Close PDF preview" onClick={onClose}><X size={20} /></button>
    </header>
    {preview ? <iframe title={file.name + ' preview'} src={preview} />
      : <p role={error ? 'alert' : 'status'}>{error || 'Preparing PDF…'}</p>}
  </aside>;
}
