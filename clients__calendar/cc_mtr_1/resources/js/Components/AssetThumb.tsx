import { useEffect, useRef, useState } from 'react';
import Icon from '@/Components/Icon';
import { acquireMediaSlot } from '@/lib/mediaQueue';
import { type MediaKind } from '@/lib/assetMedia';

/** Shows the first frame of a video once it nears the screen, a few at a time. */
function VideoFrame({ src, name }: { src: string; name: string }) {
    const holder = useRef<HTMLDivElement>(null);
    const release = useRef<(() => void) | null>(null);
    const [loadSrc, setLoadSrc] = useState<string>();
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let cancelled = false;
        const start = () => { void acquireMediaSlot().then(done => { if (cancelled) { done(); return; } release.current = done; setLoadSrc(src + '#t=0.1'); }); };
        let observer: IntersectionObserver | undefined;
        if (holder.current && 'IntersectionObserver' in window) {
            observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); start(); } }, { rootMargin: '200px' });
            observer.observe(holder.current);
        } else start();
        return () => { cancelled = true; observer?.disconnect(); release.current?.(); release.current = null; };
    }, [src]);
    const finish = () => { release.current?.(); release.current = null; };
    return <div className="client-file-preview client-video-thumb" ref={holder} aria-hidden="true">
        {!failed && <video src={loadSrc} muted playsInline preload="metadata" tabIndex={-1} aria-label={name} onLoadedData={finish} onError={() => { finish(); setFailed(true); }} />}
        {failed && <Icon name="film" size={32} />}
        <span className="client-play-badge"><Icon name="play" size={18} /></span>
    </div>;
}

export default function AssetThumb({ kind, src, name }: { kind: MediaKind; src: string; name: string }) {
    if (kind === 'image') return <img className="client-file-preview" src={src} alt={name} loading="lazy" decoding="async" />;
    if (kind === 'video') return <VideoFrame src={src} name={name} />;
    return <div className={'client-file-placeholder client-media-' + kind} aria-hidden="true">
        <Icon name={kind === 'audio' ? 'audio' : 'file'} size={32} />
        <span>{name.split('.').pop()?.toUpperCase()}</span>
        {kind === 'audio' && <span className="client-play-badge"><Icon name="play" size={18} /></span>}
    </div>;
}
