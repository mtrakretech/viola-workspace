import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BackIcon } from '../common/BackIcon';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { RenderTask } from 'pdfjs-dist/types/src/display/api';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfFile = { name: string; url: string };

function PdfPage({ pdf, pageNumber }: { pdf: PDFDocumentProxy; pageNumber: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setSize({ width: Math.max(1, Math.floor(width)), height: Math.max(1, Math.floor(height)) });
    });
    observer.observe(containerRef.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!size.width) return;
    const canvas = canvasRef.current!;
    setReady(false);
    setFailed(false);
    let cancelled = false;
    let rendering: RenderTask | undefined;

    void pdf.getPage(pageNumber).then(async page => {
      if (cancelled) return;
      const original = page.getViewport({ scale: 1 });
      const scale = Math.min(size.width / original.width, size.height / original.height);
      const viewport = page.getViewport({ scale: scale * Math.min(window.devicePixelRatio || 1, 2) });
      canvas.style.width = scale * original.width + 'px';
      canvas.style.height = scale * original.height + 'px';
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
  }, [pdf, pageNumber, size]);

  return <div className="ai-pdf-page" ref={containerRef}>
    {!ready && <p role={failed ? 'alert' : 'status'}>{failed ? 'This page could not be rendered. You can still download the PDF.' : 'Rendering page…'}</p>}
    <canvas ref={canvasRef} hidden={!ready} role="img" aria-label={'PDF page ' + pageNumber} />
  </div>;
}

export default function PdfPreview({ file, onClose }: { file: PdfFile; onClose: () => void }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => { dialog.close(); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);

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

  return createPortal(<dialog ref={dialogRef} className="ai-pdf-preview ai-pdf-modal" aria-label="PDF preview" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><button type="button" aria-label="Back to conversation" onClick={onClose}><BackIcon size={20} /></button><strong title={file.name}>{file.name}</strong>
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
  </dialog>, document.body);
}
