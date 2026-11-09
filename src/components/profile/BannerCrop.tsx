import React, { useEffect, useRef, useState } from 'react';

export function BannerCrop({ source, ratio, onApply, onCancel }: { source: string; ratio: number; onApply: (image: string) => void; onCancel: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const drag = useRef<{id:number; x:number; y:number} | null>(null);
  const [error, setError] = useState('');
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    cancel.current?.focus();
    const img = new Image();
    img.onload = () => { image.current = img; setReady(true); };
    img.onerror = () => setError('Cannot open this image. Choose another file.');
    img.src = source;
    return () => { img.onload = null; img.onerror = null; previous?.focus(); };
  }, [source]);
  useEffect(() => {
    const target = canvas.current; const img = image.current;
    if (!ready || !target || !img) return;
    const context = target.getContext('2d');
    if (!context) { setError('Image editing is unavailable in this browser.'); return; }
    const scale = Math.max(target.width / img.width, target.height / img.height) * zoom;
    const width = target.width / scale, height = target.height / scale;
    context.clearRect(0, 0, target.width, target.height);
    context.drawImage(img, (img.width - width) * x / 100, (img.height - height) * y / 100, width, height, 0, 0, target.width, target.height);
  }, [ready, zoom, x, y, ratio]);
  return <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="banner-crop-title" onKeyDown={event => {
    if (event.key === 'Escape') { event.stopPropagation(); onCancel(); }
    if (event.key === 'Tab') {
      const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), canvas');
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  }}>
    <section className="w-full max-w-2xl space-y-5 rounded-2xl border border-white/10 bg-[var(--ui-color-bc254dc297,#141819)] p-5 text-white shadow-2xl">
      <header><h2 id="banner-crop-title" className="font-semibold" data-ui-copy="copy-69375bcd724b">Crop cover image</h2><p className="mt-1 text-sm text-zinc-400" data-ui-copy="copy-6a0faf6973c4">Drag to reposition. Use + or − to zoom.</p></header>
      <canvas ref={canvas} width={1800} height={Math.round(1800 / ratio)} className="block w-full touch-none cursor-grab rounded-xl bg-black active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-white" style={{ aspectRatio: ratio }} tabIndex={0} aria-label="Cover crop. Drag to move. Arrow keys move; plus and minus zoom."
        onPointerDown={event => {
          if (event.button !== 0 || drag.current) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerMove={event => {
          const previous = drag.current, img = image.current, target = canvas.current;
          if (!previous || previous.id !== event.pointerId || !img || !target) return;
          const scale = Math.max(target.width / img.width, target.height / img.height) * zoom;
          const rect = target.getBoundingClientRect();
          const overflowX = img.width * scale - target.width, overflowY = img.height * scale - target.height;
          const dx = (event.clientX - previous.x) * target.width / rect.width;
          const dy = (event.clientY - previous.y) * target.height / rect.height;
          if (overflowX > 0) setX(value => Math.max(0, Math.min(100, value - dx / overflowX * 100)));
          if (overflowY > 0) setY(value => Math.max(0, Math.min(100, value - dy / overflowY * 100)));
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={event => {
          const step = event.shiftKey ? 10 : 2;
          if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(event.key)) event.preventDefault();
          if (event.key === 'ArrowLeft') setX(value => Math.min(100,value+step));
          if (event.key === 'ArrowRight') setX(value => Math.max(0,value-step));
          if (event.key === 'ArrowUp') setY(value => Math.min(100,value+step));
          if (event.key === 'ArrowDown') setY(value => Math.max(0,value-step));
          if (event.key === '+' || event.key === '=') setZoom(value => Math.min(3,value+0.1));
          if (event.key === '-') setZoom(value => Math.max(1,value-0.1));
        }} data-ui-aria-label="copy-74d62adc0236" />
      <div className="flex items-center justify-center gap-4"><button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(value => Math.max(1,value-0.1))} className="h-10 w-10 rounded-xl border border-white/15 text-xl disabled:opacity-30" data-ui-copy="copy-b5c0612deeea" data-ui-aria-label="copy-eb98da1b54a5">−</button><span className="text-xs text-zinc-400" aria-live="polite">{Math.round(zoom*100)}%</span><button type="button" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom(value => Math.min(3,value+0.1))} className="h-10 w-10 rounded-xl border border-white/15 text-xl disabled:opacity-30" data-ui-copy="copy-c7321ce675f2" data-ui-aria-label="copy-75bda63e1c25">+</button></div>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      <footer className="flex justify-end gap-3"><button ref={cancel} type="button" onClick={onCancel} className="rounded-xl px-4 py-2 text-sm text-zinc-300" data-ui-copy="copy-97f46b63ed8b">Cancel</button><button type="button" disabled={!ready || Boolean(error)} onClick={() => {
        try { const result = canvas.current?.toDataURL('image/jpeg', 0.85); if (result) onApply(result); }
        catch { setError('Could not crop the image. Try a smaller file.'); }
      }} className="rounded-xl bg-[var(--workspace-primary)] px-4 py-2 text-sm font-semibold text-black disabled:opacity-40" data-ui-copy="copy-b1a58bd5850c">Apply crop</button></footer>
    </section>
  </div>;
}
