import { useEffect, useRef, useState } from 'react';
import { acquireImageSlot } from '../../lib/imageQueue';

/** Loads only when near the screen and only a few at a time (see imageQueue). */
export function QueuedImage({ src, alt, className, onLoad, onError }: { src: string; alt: string; className?: string; onLoad?: () => void; onError?: () => void }) {
  const ref = useRef<HTMLImageElement>(null);
  const release = useRef<(() => void) | null>(null);
  const [loadSrc, setLoadSrc] = useState<string>();
  useEffect(() => {
    setLoadSrc(undefined);
    let cancelled = false;
    const start = () => { void acquireImageSlot().then(done => { if (cancelled) { done(); return; } release.current = done; setLoadSrc(src); }); };
    const holder = ref.current?.parentElement;
    let observer: IntersectionObserver | undefined;
    if (holder && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); start(); } }, { rootMargin: '300px' });
      observer.observe(holder);
    } else start();
    return () => { cancelled = true; observer?.disconnect(); release.current?.(); release.current = null; };
  }, [src]);
  const finish = () => { release.current?.(); release.current = null; };
  return <img ref={ref} src={loadSrc} alt={alt} className={className} decoding="async" onLoad={() => { finish(); onLoad?.(); }} onError={() => { finish(); onError?.(); }} />;
}
