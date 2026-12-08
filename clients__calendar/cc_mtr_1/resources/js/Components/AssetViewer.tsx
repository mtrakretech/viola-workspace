import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/Components/Icon';
import { canEmbedPdf, likelyUnplayable, type MediaKind } from '@/lib/assetMedia';

export type ViewerItem = { id: number; name: string; kind: MediaKind; src: string; downloadUrl: string };

type Props = {
    items: ViewerItem[];
    index: number;
    onChange: (index: number) => void;
    onClose: () => void;
    onDownload: (event: React.MouseEvent<HTMLAnchorElement>, item: ViewerItem) => void;
};

const FOCUSABLE = 'a[href],button:not([disabled]),video[controls],audio[controls],iframe,[tabindex]:not([tabindex="-1"])';

export default function AssetViewer({ items, index, onChange, onClose, onDownload }: Props) {
    const item = items[index];
    const total = items.length;
    const dialog = useRef<HTMLDivElement>(null);
    const swipe = useRef<{ x: number; y: number } | null>(null);
    const [failed, setFailed] = useState(false);
    const [ready, setReady] = useState(false);
    const [zoomed, setZoomed] = useState(false);
    const unsupported = useMemo(() => (item.kind === 'video' || item.kind === 'audio') && likelyUnplayable(item.name), [item.id]);
    const embedPdf = useMemo(canEmbedPdf, []);
    const embedded = useMemo(() => window.self !== window.top, []);
    const go = useCallback((next: number) => { if (next >= 0 && next < total) onChange(next); }, [total, onChange]);

    useEffect(() => { setFailed(false); setReady(false); setZoomed(false); }, [item.id]);

    // Keep the page behind still, and hand focus back to the tile that opened the viewer.
    useEffect(() => {
        const opener = document.activeElement as HTMLElement | null;
        const html = document.documentElement.style.overflow;
        document.documentElement.style.overflow = 'hidden';
        dialog.current?.focus();
        return () => { document.documentElement.style.overflow = html; if (opener?.isConnected) opener.focus(); };
    }, []);

    useEffect(() => {
        const keys = (event: KeyboardEvent) => {
            if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
            if (event.key === 'Tab' && dialog.current) {
                const nodes = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(node => node.offsetParent !== null);
                if (!nodes.length) return;
                const first = nodes[0], last = nodes[nodes.length - 1];
                if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
                return;
            }
            // Arrow keys belong to the player while a video, song or frame has focus.
            if ((event.target as HTMLElement).closest?.('video,audio,iframe,input,textarea')) return;
            if (event.key === 'ArrowRight') go(index + 1);
            if (event.key === 'ArrowLeft') go(index - 1);
        };
        window.addEventListener('keydown', keys);
        return () => window.removeEventListener('keydown', keys);
    }, [index, go, onClose]);

    const icon = item.kind === 'video' ? 'film' : item.kind === 'audio' ? 'audio' : item.kind === 'pdf' ? 'file' : 'image';
    const stage = () => {
        if (failed) {
            return <div className="asset-viewer-message" role="alert">
                <Icon name={icon} size={36} />
                <strong>{item.kind === 'video' || item.kind === 'audio' ? "This browser can't play this file" : "This file can't be previewed here"}</strong>
                <p>{item.kind === 'video' ? 'Some phones and browsers cannot play every video format. Open it in a new tab or download it to watch on this device.' : 'Open it in a new tab or download it instead.'}</p>
                <div><a className="asset-viewer-button" href={item.src} target="_blank" rel="noopener noreferrer"><Icon name="external" size={16} />Open in new tab</a>
                <a className="asset-viewer-button" href={item.downloadUrl} target="_top" onClick={event => onDownload(event, item)}><Icon name="download" size={16} />Download</a></div>
            </div>;
        }
        if (item.kind === 'image') {
            return <div className={'asset-viewer-image' + (zoomed ? ' is-zoomed' : '')}>
                {!ready && <span className="asset-viewer-spinner" role="status" aria-label="Loading" />}
                <img key={item.id} src={item.src} alt={item.name} draggable={false} onLoad={() => setReady(true)} onError={() => setFailed(true)} onClick={() => setZoomed(value => !value)} />
            </div>;
        }
        if (item.kind === 'video') {
            return <div className="asset-viewer-video">
                {!ready && <span className="asset-viewer-spinner" role="status" aria-label="Loading" />}
                {unsupported && <p className="asset-viewer-note" role="status">This browser may not support this video format.</p>}
                <video key={item.id} src={item.src} controls playsInline autoPlay preload="auto" onLoadedData={() => setReady(true)} onError={() => setFailed(true)} />
            </div>;
        }
        if (item.kind === 'audio') {
            return <div className="asset-viewer-audio">
                <span className="asset-viewer-audio-art"><Icon name="audio" size={44} /></span>
                <strong>{item.name}</strong>
                {unsupported && <p className="asset-viewer-note" role="status">This browser may not support this audio format.</p>}
                <audio key={item.id} src={item.src} controls autoPlay preload="metadata" onError={() => setFailed(true)} />
            </div>;
        }
        return embedPdf
            ? <iframe key={item.id} className="asset-viewer-pdf" title={item.name} src={item.src + '#toolbar=1&navpanes=0'} />
            : <div className="asset-viewer-message">
                <Icon name="file" size={36} />
                <strong>{item.name}</strong>
                <p>PDF files open in your device's own viewer.</p>
                <div><a className="asset-viewer-button is-primary" href={item.src} target="_blank" rel="noopener noreferrer"><Icon name="external" size={16} />Open PDF</a>
                <a className="asset-viewer-button" href={item.downloadUrl} target="_top" onClick={event => onDownload(event, item)}><Icon name="download" size={16} />Download</a></div>
            </div>;
    };

    return <div className={'asset-viewer' + (embedded ? ' is-embedded' : '')} role="dialog" aria-modal="true" aria-label={'Preview ' + item.name} tabIndex={-1} ref={dialog}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        <header className="asset-viewer-bar">
            <div className="asset-viewer-title"><Icon name={icon} size={18} /><strong title={item.name}>{item.name}</strong></div>
            {total > 1 && <div className="asset-viewer-pager" role="group" aria-label="Browse files">
                <button type="button" aria-label="Previous file" disabled={index === 0} onClick={() => go(index - 1)}><Icon name="chevron-left" size={18} /></button>
                <span aria-live="polite">{index + 1} / {total}</span>
                <button type="button" aria-label="Next file" disabled={index === total - 1} onClick={() => go(index + 1)}><Icon name="chevron-right" size={18} /></button>
            </div>}
            <div className="asset-viewer-actions">
                <a href={item.src} target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab" title="Open in a new tab"><Icon name="external" size={18} /></a>
                <a href={item.downloadUrl} target="_top" aria-label="Download" title="Download" onClick={event => onDownload(event, item)}><Icon name="download" size={18} /></a>
                <button type="button" aria-label="Close preview" title="Close" onClick={onClose}><Icon name="close" size={18} /></button>
            </div>
        </header>
        <div className="asset-viewer-stage" data-kind={item.kind}
            onPointerDown={event => { swipe.current = event.pointerType === 'touch' ? { x: event.clientX, y: event.clientY } : null; }}
            onPointerUp={event => {
                const start = swipe.current; swipe.current = null;
                if (!start || item.kind !== 'image' || zoomed) return;
                const dx = event.clientX - start.x, dy = event.clientY - start.y;
                if (Math.abs(dx) > 60 && Math.abs(dy) < 50) go(index + (dx < 0 ? 1 : -1));
            }}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
            {stage()}
        </div>
    </div>;
}
