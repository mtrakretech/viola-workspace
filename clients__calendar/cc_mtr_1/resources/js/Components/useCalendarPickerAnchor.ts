import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

// Reserve the same bottom clearance as embedded Dashboard content so the
// parent's floating navigation cannot cover options inside this iframe.
export default function useCalendarPickerAnchor() {
    const ref = useRef<HTMLButtonElement>(null);
    const [placement, setPlacement] = useState<{ to: 'bottom start' | 'top start'; height: number }>({ to: 'bottom start', height: 240 });
    useLayoutEffect(() => {
        const update = () => {
            if (!ref.current) return;
            const rect = ref.current.getBoundingClientRect();
            const viewport = window.visualViewport;
            const top = viewport?.offsetTop ?? 0;
            const bottom = top + (viewport?.height ?? window.innerHeight);
            const below = Math.max(0, bottom - rect.bottom - 120);
            const above = Math.max(0, rect.top - top - 12);
            const to = below >= Math.min(240, above) ? 'bottom start' : 'top start';
            const height = Math.max(0, Math.min(320, (to === 'bottom start' ? below : above) - 6));
            setPlacement(current => current.to === to && current.height === height ? current : { to, height });
        };
        update();
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);
        window.visualViewport?.addEventListener('resize', update);
        return () => {
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
            window.visualViewport?.removeEventListener('resize', update);
        };
    }, []);
    return { ref, anchor: { to: placement.to, gap: 6, padding: 12 }, style: { '--anchor-max-height': `${placement.height}px` } as CSSProperties };
}
