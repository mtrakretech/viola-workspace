export type MediaKind = 'image' | 'video' | 'audio' | 'pdf';

const KINDS: Record<string, MediaKind> = {
    jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image', avif: 'image', svg: 'image',
    mp4: 'video', m4v: 'video', mov: 'video', webm: 'video', ogv: 'video',
    mp3: 'audio', m4a: 'audio', aac: 'audio', wav: 'audio', ogg: 'audio', oga: 'audio', flac: 'audio',
    pdf: 'pdf',
};
const MIME: Record<string, string> = {
    mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', ogv: 'video/ogg',
    mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', flac: 'audio/flac',
};

const extension = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

export const mediaKind = (name: string): MediaKind | null => KINDS[extension(name)] ?? null;

/** True when this browser says it cannot decode the format (for example a .mov on some Android browsers). */
export function likelyUnplayable(name: string): boolean {
    const mime = MIME[extension(name)];
    if (!mime || typeof document === 'undefined') return false;
    return document.createElement(mime.startsWith('video') ? 'video' : 'audio').canPlayType(mime) === '';
}

/** Browsers differ widely on framed PDFs (blank panels, first page only), so PDFs always open in the device's own viewer. */
export function canEmbedPdf(): boolean {
    return false;
}
