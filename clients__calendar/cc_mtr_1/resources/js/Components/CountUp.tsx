import { useEffect, useRef, useState } from 'react';

export function countAt(value: number, progress: number) {
    return Math.floor(value * (1 - (1 - Math.max(0, Math.min(1, progress))) ** 3));
}

export default function CountUp({ value, replayOnView = false }: { value: number; replayOnView?: boolean }) {
    const element = useRef<HTMLDataElement>(null);
    const [display, setDisplay] = useState(value);
    useEffect(() => {
        const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
        let frame = 0;
        let observer: IntersectionObserver | undefined;
        const finish = () => { observer?.disconnect(); cancelAnimationFrame(frame); setDisplay(value); };
        if (preference.matches || !Number.isSafeInteger(value) || value <= 0) {
            finish();
            return;
        }
        const startCount = () => {
            cancelAnimationFrame(frame);
            setDisplay(0);
            const start = performance.now() + 400;
            const tick = (now: number) => {
                const progress = (now - start) / 1100;
                setDisplay(countAt(value, progress));
                if (progress < 1) frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
        };
        if (replayOnView && element.current && 'IntersectionObserver' in window) {
            observer = new IntersectionObserver(entries => {
                for (const entry of entries) {
                    if (entry.isIntersecting) startCount();
                    else { cancelAnimationFrame(frame); setDisplay(0); }
                }
            });
            observer.observe(element.current);
        } else startCount();
        preference.addEventListener('change', finish);
        return () => {
            observer?.disconnect();
            cancelAnimationFrame(frame);
            preference.removeEventListener('change', finish);
        };
    }, [value, replayOnView]);
    return <data ref={element} value={value} aria-label={String(value)}><span aria-hidden="true">{display}</span></data>;
}
