import { Images, LayoutGrid, X } from 'lucide-react';

export const isVideo = (file: File) => file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(file.name);

/** The newest photo chosen from the phone, for the camera's gallery button. It stays until the app is closed. */
let last = '';
export const lastPhoto = () => last;
export function remember(files: File[]) {
  const photo = files.find(file => !isVideo(file));
  if (!photo) return;
  if (last) URL.revokeObjectURL(last);
  last = URL.createObjectURL(photo);
}

/** Several files were chosen at once: one picture made of all of them, or a story for each. */
export function SeveralFiles({ files, busy, error, canPhoto, onCollage, onShare, onClose }: { files: File[]; busy: boolean; error: string; canPhoto: boolean; onCollage: () => void; onShare: () => void; onClose: () => void }) {
  const joins = canPhoto && files.length < 7 && files.every(file => !isVideo(file));
  return <><button type="button" className="st-shade" aria-label="Close chosen files" disabled={busy} onClick={onClose} />
    <div className="st-sheet"><header className="st-head"><h2>{files.length} chosen</h2><button type="button" className="st-icon" aria-label="Close panel" disabled={busy} onClick={onClose}><X size={20} /></button></header><div className="st-sheet-body">
      <div className="st-kinds">{joins && <button type="button" disabled={busy} onClick={onCollage}><LayoutGrid />One collage</button>}<button type="button" disabled={busy} onClick={onShare}><Images />Share {files.length} stories</button></div>
      {busy && <p className="st-hint">Opening…</p>}{error && <p className="st-error" role="alert">{error}</p>}
    </div></div></>;
}
