import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';

type Props = { onClose: () => void; onCapture: (image: string) => void; onFallback: () => void };
export function CameraCapture({ onClose, onCapture, onFallback }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useWorkspaceDialog(panel, true, onClose);
  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | undefined;
    setReady(false); setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is unavailable here. Open the workspace over HTTPS or use your device camera.');
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } }, audio: false }).then(async result => {
      if (cancelled) { result.getTracks().forEach(track => track.stop()); return; }
      stream = result;
      if (video.current) { video.current.srcObject = result; await video.current.play(); }
    }).catch(cause => {
      if (!cancelled) setError(cause?.name === 'NotAllowedError' ? 'Camera permission was not granted. Allow camera access in your browser settings and try again.' : 'The camera is unavailable or being used by another app. Try your device camera instead.');
    });
    return () => { cancelled = true; stream?.getTracks().forEach(track => track.stop()); };
  }, [facing]);
  function capture() {
    const source = video.current;
    if (!source?.videoWidth || !ready) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(source.videoWidth, source.videoHeight));
    canvas.width = Math.round(source.videoWidth * scale); canvas.height = Math.round(source.videoHeight * scale);
    canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
    onCapture(canvas.toDataURL('image/jpeg', .92));
  }
  return <div className="profile-camera-overlay"><div ref={panel} className="profile-camera-panel" role="dialog" aria-modal="true" aria-label="Take a new photo">
    <header><h2>Take a new photo</h2><button type="button" onClick={onClose} aria-label="Close camera"><X size={22}/></button></header>
    <video ref={video} autoPlay playsInline muted onLoadedData={() => setReady(true)} style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
    {error ? <p role="alert">{error}</p> : !ready && <p role="status">Opening camera…</p>}
    <div className="profile-camera-actions"><button type="button" onClick={() => setFacing(value => value === 'user' ? 'environment' : 'user')}>Switch camera</button><button type="button" onClick={capture} disabled={!ready || !!error}><Camera size={20}/>Take photo</button></div>
    {error && <button type="button" onClick={onFallback}>Use device camera</button>}
  </div></div>;
}
