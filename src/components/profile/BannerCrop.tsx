import React, { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';

export function BannerCrop({ source, ratio, onApply, onCancel, avatar = false }: { source: string; ratio: number; onApply: (image: string) => void; onCancel: () => void; avatar?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const drag = useRef<{id:number; x:number; y:number} | null>(null);
  const [error, setError] = useState('');
  const [showGrid, setShowGrid] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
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
  return <div className={`crop-overlay${avatar ? ' crop-overlay-avatar' : ''}`} role="dialog" aria-modal="true" aria-label={avatar ? 'Edit profile photo' : 'Crop cover image'} onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); onCancel(); }
      if (event.key === 'Tab') {
        const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), canvas');
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }}>
    <section className={`crop-card${avatar ? ' crop-card-avatar' : ''}`}>
      {!avatar && <header><h2 id="banner-crop-title" className="font-semibold" data-ui-copy="copy-69375bcd724b">Crop cover image</h2><p className="mt-1 text-sm text-zinc-400" data-ui-copy="copy-6a0faf6973c4">Drag to reposition. Use + or − to zoom.</p></header>}
      <div className={`crop-frame${avatar ? ' crop-frame-avatar' : ''}${showGrid ? ' is-adjusting' : ''}`} onTouchStart={event => { if (avatar && event.touches.length === 2) { pinch.current = { distance: Math.hypot(event.touches[0].clientX-event.touches[1].clientX,event.touches[0].clientY-event.touches[1].clientY), zoom }; setShowGrid(true); } }} onTouchMove={event => { if (avatar && event.touches.length === 2 && pinch.current) { event.preventDefault(); const distance = Math.hypot(event.touches[0].clientX-event.touches[1].clientX,event.touches[0].clientY-event.touches[1].clientY); setZoom(Math.max(1,Math.min(3,pinch.current.zoom * distance / Math.max(1,pinch.current.distance)))); } }} onTouchEnd={() => { pinch.current = null; window.setTimeout(() => setShowGrid(false),450); }}>
      <canvas ref={canvas} width={avatar ? 900 : 1800} height={Math.round((avatar ? 900 : 1800) / ratio)} className="block w-full touch-none cursor-grab rounded-xl bg-black active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-white" style={{ aspectRatio: ratio }} tabIndex={0} aria-label="Image crop. Drag to move; pinch or use the mouse wheel to zoom."
        onPointerDown={event => {
          if (event.pointerType === 'touch') {
            event.currentTarget.setPointerCapture(event.pointerId);
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (pointers.current.size === 2) {
              const [a, b] = [...pointers.current.values()];
              pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom };
              drag.current = null;
              return;
            }
          }
          if (event.button !== 0 || drag.current) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerMove={event => {
          if (event.pointerType === 'touch' && pointers.current.has(event.pointerId)) {
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (pointers.current.size === 2 && pinch.current) {
              const [a, b] = [...pointers.current.values()];
              const distance = Math.hypot(a.x - b.x, a.y - b.y);
              setShowGrid(true);
              setZoom(Math.max(1, Math.min(3, pinch.current.zoom * distance / Math.max(1, pinch.current.distance))));
              return;
            }
          }
          if (event.pointerType === 'touch' && pinch.current && pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            const distance = Math.hypot(a.x - b.x, a.y - b.y);
            setShowGrid(true);
            setZoom(Math.max(1, Math.min(3, pinch.current.zoom * distance / Math.max(1, pinch.current.distance))));
            return;
          }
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
        onPointerUp={event => { pointers.current.delete(event.pointerId); drag.current = null; pinch.current = null; if (pointers.current.size === 1) { const [id, point] = [...pointers.current.entries()][0]; drag.current = { id, x: point.x, y: point.y }; } window.setTimeout(() => setShowGrid(false), 450); }} onPointerCancel={event => { pointers.current.delete(event.pointerId); drag.current = null; pinch.current = null; }} onLostPointerCapture={event => { pointers.current.delete(event.pointerId); drag.current = null; }}
        onWheel={event => { event.preventDefault(); setShowGrid(true); setZoom(value => Math.max(1,Math.min(3,value + (event.deltaY < 0 ? 0.08 : -0.08)))); window.clearTimeout((window as Window & { __cropGridTimer?: number }).__cropGridTimer); (window as Window & { __cropGridTimer?: number }).__cropGridTimer = window.setTimeout(() => setShowGrid(false), 450); }}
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
      {showGrid && <div className="crop-grid" aria-hidden="true"><i/><i/></div>}
      </div>
      {!avatar && <div className="flex items-center justify-center gap-4"><button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(value => Math.max(1,value-0.1))} className="h-10 w-10 rounded-xl border border-white/15 text-xl disabled:opacity-30" data-ui-copy="copy-b5c0612deeea">−</button><span className="text-xs text-zinc-400" aria-live="polite">{Math.round(zoom*100)}%</span><button type="button" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom(value => Math.min(3,value+0.1))} className="h-10 w-10 rounded-xl border border-white/15 text-xl" data-ui-copy="copy-c7321ce675f2">+</button></div>}
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      <footer className={`crop-actions${avatar ? ' crop-actions-avatar' : ''}`}><button ref={cancel} type="button" aria-label="Cancel crop" onClick={onCancel} className={avatar ? 'crop-icon-button' : 'rounded-xl px-4 py-2 text-sm text-zinc-300'}>{avatar ? <X size={19}/> : 'Cancel'}</button><button type="button" aria-label={avatar ? 'Apply crop' : undefined} disabled={!ready || Boolean(error)} onClick={() => {
        try { const result = canvas.current?.toDataURL('image/jpeg', 0.85); if (result) onApply(result); }
        catch { setError('Could not crop the image. Try a smaller file.'); }
      }} className={avatar ? 'crop-icon-button crop-apply-icon' : 'rounded-xl bg-[var(--workspace-primary)] px-4 py-2 text-sm font-semibold text-black disabled:opacity-40'}>{avatar ? <Check size={20}/> : 'Apply crop'}</button></footer>
    </section>
  </div>;
}
