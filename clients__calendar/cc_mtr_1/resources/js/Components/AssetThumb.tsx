import { useEffect, useRef, useState } from 'react';
import Icon from '@/Components/Icon';
import { acquireMediaSlot } from '@/lib/mediaQueue';
import { type MediaKind } from '@/lib/assetMedia';

/** Gives out the address once the holder nears the screen, a few at a time. */
function useQueuedSource(src: string) {
    const holder = useRef<HTMLDivElement>(null);
    const release = useRef<(() => void) | null>(null);
    const [loadSrc, setLoadSrc] = useState<string>();
    useEffect(() => {
        setLoadSrc(undefined);
        let cancelled = false;
        const start = () => { void acquireMediaSlot().then(done => { if (cancelled) { done(); return; } release.current = done; setLoadSrc(src); }); };
        let observer: IntersectionObserver | undefined;
        if (holder.current && 'IntersectionObserver' in window) {
            observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); start(); } }, { rootMargin: '200px' });
            observer.observe(holder.current);
        } else start();
        return () => { cancelled = true; observer?.disconnect(); release.current?.(); release.current = null; };
    }, [src]);
    const finish = () => { release.current?.(); release.current = null; };
    return { holder, loadSrc, finish };
}

function ImageThumb({ src, name }: { src: string; name: string }) {
    const { holder, loadSrc, finish } = useQueuedSource(src);
    return <div className="client-file-preview client-image-thumb" ref={holder}>
        {loadSrc && <img src={loadSrc} alt={name} decoding="async" onLoad={finish} onError={finish} />}
    </div>;
}

/** Shows the first frame of a video. */
function VideoFrame({ src, name }: { src: string; name: string }) {
    const { holder, loadSrc, finish } = useQueuedSource(src + '#t=0.1');
    const [failed, setFailed] = useState(false);
    return <div className="client-file-preview client-video-thumb" ref={holder} aria-hidden="true">
        {!failed && <video src={loadSrc} muted playsInline preload="metadata" tabIndex={-1} aria-label={name} onLoadedData={finish} onError={() => { finish(); setFailed(true); }} />}
        {failed && <Icon name="film" size={32} />}
        <span className="client-play-badge"><Icon name="play" size={18} /></span>
    </div>;
}

export default function AssetThumb({ kind, src, name }: { kind: MediaKind; src: string; name: string }) {
    if (kind === 'image') return <ImageThumb src={src + '?preview=1'} name={name} />;
    if (kind === 'video') return <VideoFrame src={src} name={name} />;
    return <div className={'client-file-placeholder client-media-' + kind} aria-hidden="true">
        <Icon name={kind === 'audio' ? 'audio' : 'file'} size={32} />
        <span>{name.split('.').pop()?.toUpperCase()}</span>
        {kind === 'audio' && <span className="client-play-badge"><Icon name="play" size={18} /></span>}
    </div>;
}
