import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { RenderTask } from 'pdfjs-dist/types/src/display/api';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfFile = { name: string; url: string };

function PdfPage({ pdf, pageNumber }: { pdf: PDFDocumentProxy; pageNumber: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      setWidth(Math.max(1, Math.floor(entries[0].contentRect.width)));
    });
    observer.observe(containerRef.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    const canvas = canvasRef.current!;
    setReady(false);
    setFailed(false);
    let cancelled = false;
    let rendering: RenderTask | undefined;

    void pdf.getPage(pageNumber).then(async page => {
      if (cancelled) return;
      const pixels = width * Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: pixels / page.getViewport({ scale: 1 }).width });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      rendering = page.render({ canvas, viewport });
      await rendering.promise;
      if (!cancelled) setReady(true);
    }).catch(() => { if (!cancelled) setFailed(true); });

    return () => {
      cancelled = true;
      rendering?.cancel();
    };
  }, [pdf, pageNumber, width]);

  return <div className="ai-pdf-page" ref={containerRef}>
    {!ready && <p role={failed ? 'alert' : 'status'}>{failed ? 'This page could not be rendered. You can still download the PDF.' : 'Rendering page…'}</p>}
    <canvas ref={canvasRef} hidden={!ready} role="img" aria-label={'PDF page ' + pageNumber} />
  </div>;
}

export default function PdfPreview({ file, onClose }: { file: PdfFile; onClose: () => void }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let loading: ReturnType<typeof getDocument> | undefined;

    void fetch(file.url, { signal: controller.signal }).then(async response => {
      if (!response.ok || !response.headers.get('content-type')?.startsWith('application/pdf')) {
        throw new Error('The file could not be loaded as a PDF.');
      }
      const data = new Uint8Array(await response.arrayBuffer());
      if (new TextDecoder().decode(data.subarray(0, 5)) !== '%PDF-') {
        throw new Error('The returned file is not a PDF.');
      }
      if (controller.signal.aborted) return;
      loading = getDocument({ data, useWasm: false });
      const document = await loading.promise;
      if (!controller.signal.aborted) setPdf(document);
    }).catch(() => {
      if (!controller.signal.aborted) setError('This PDF could not be previewed. You can still try downloading it.');
    });

    return () => {
      controller.abort();
      void loading?.destroy().catch(() => undefined);
    };
  }, [file.url]);

  return <aside className="ai-pdf-preview" aria-label="PDF preview">
    <header><button type="button" aria-label="Back to conversation" onClick={onClose}><ChevronLeft size={20} /></button><strong title={file.name}>{file.name}</strong>
      <a aria-label="Download PDF" href={file.url} download={file.name}><Download size={19} /></a>
      <button type="button" aria-label="Close PDF preview" onClick={onClose}><X size={20} /></button>
    </header>
    {pdf ? <PdfPage key={page} pdf={pdf} pageNumber={page} />
      : <p role={error ? 'alert' : 'status'}>{error || 'Preparing PDF…'}</p>}
    {pdf && <footer>
      <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={18} /></button>
      <span aria-live="polite">Page {page} of {pdf.numPages}</span>
      <button type="button" aria-label="Next page" disabled={page === pdf.numPages} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></button>
    </footer>}
  </aside>;
}
