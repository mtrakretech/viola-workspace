import React, { useEffect, useId, useRef } from 'react';

/** Size-aware optical maps for each header capsule. Only the backdrop is warped. */
export function LiquidGlassLens() {
  const svg = useRef<SVGSVGElement>(null);
  const id = 'liquid-lens-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [controls, setControls] = React.useState<Element[]>([]);
  useEffect(() => {
    const header = svg.current?.parentElement;
    if (header) setControls(Array.from(header.querySelectorAll('.liquid-glass-material')));
  }, []);
  useEffect(() => {
    let frame = 0;
    const sizes = new WeakMap<Element, string>();
    const update = () => {
      controls.forEach((element, index) => {
        const w = Math.round(element.clientWidth);
        const h = Math.round(element.clientHeight);
        if (!w || !h || sizes.get(element) === w + ':' + h) return;
        const image = svg.current?.querySelector('#' + id + '-map-' + index);
        if (!image) return;
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const pixels = ctx.createImageData(w, h);
        const mapScale = Math.max(35, w * (1 - 1 / 1.15) + 35);
        svg.current?.querySelector('#' + id + '-' + index + ' feDisplacementMap')?.setAttribute('scale', String(mapScale));
        const r = Math.min(w, h) / 2;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const dx = x - Math.max(r, Math.min(w - r, x));
            const dy = y - h / 2;
            const d = Math.hypot(dx, dy);
            const depth = r - d;
            const strength = depth >= 0 && depth < 20 ? Math.pow(1 - depth / 20, 1.5) : 0;
            const i = (y * w + x) * 4;
            const stretchX = (x - w / 2) * (1 / 1.15 - 1);
            const stretchY = (y - h / 2) * (1 / 1.15 - 1);
            pixels.data[i] = Math.max(0, Math.min(255, 128 + 255 * (stretchX / mapScale + (17.5 / mapScale) * (dx / (d || 1)) * strength)));
            pixels.data[i + 1] = Math.max(0, Math.min(255, 128 + 255 * (stretchY / mapScale + (17.5 / mapScale) * (dy / (d || 1)) * strength)));
            pixels.data[i + 2] = 128; pixels.data[i + 3] = 255;
          }
        }
        ctx.putImageData(pixels, 0, 0);
        image.setAttribute('width', String(w)); image.setAttribute('height', String(h));
        image.setAttribute('href', canvas.toDataURL());
        (element as HTMLElement).style.setProperty('--liquid-lens-filter', 'url("#' + id + '-' + index + '")');
        sizes.set(element, w + ':' + h);
      });
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    controls.forEach(element => observer.observe(element));
    schedule();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); controls.forEach(element => (element as HTMLElement).style.removeProperty('--liquid-lens-filter')); };
  }, [controls, id]);
  return <svg ref={svg} width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true" focusable="false">
    <defs>{controls.map((_, index) => <filter key={index} id={id + '-' + index} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feImage id={id + '-map-' + index} x="0" y="0" result="map" preserveAspectRatio="none" />
      <feDisplacementMap in="SourceGraphic" in2="map" scale="35" xChannelSelector="R" yChannelSelector="G" />
    </filter>)}</defs>
  </svg>;
}
