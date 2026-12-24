import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Trash2, X } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import { Cover, MusicList, type Track } from './StoryMusic';
import { mediaUrl, message } from './stories';

/** A song from the library beside the story. "start" is where it begins and "plays" how long it lasts, in seconds. */
export type Sound = { track: Track; plays?: number; url: string; name: string; seconds: number; start: number; volume: number; original: number };
/** Same limit as App\Support\StoryMedia. */
export const SOUND_SECONDS = 15;
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Plays the chosen part while composing: beside the video, or over and over with a photo or text. */
export function useSoundPreview(sound: Sound | null, video: React.RefObject<HTMLVideoElement | null>, length: number, silent: boolean) {
  const start = sound?.start ?? 0; const lasts = Math.min(length, sound?.plays ?? length); const volume = (sound?.volume ?? 100) / 100; const original = silent ? 0 : sound ? sound.original / 100 : 1;
  const player = useRef<HTMLAudioElement | null>(null);
  useEffect(() => { if (video.current) { video.current.volume = original; video.current.muted = original === 0; } });
  useEffect(() => { if (player.current) player.current.volume = volume; }, [volume]);
  useEffect(() => {
    if (!sound?.url || silent) return;
    const audio = new Audio(sound.url); player.current = audio; audio.volume = volume;
    const clip = video.current; let last = 0;
    const from = () => start + (clip && clip.readyState ? clip.currentTime : 0);
    const go = () => { audio.currentTime = from(); void audio.play().catch(() => {}); };
    audio.addEventListener('loadedmetadata', go, { once: true });
    const timer = window.setInterval(() => {
      const at = clip ? clip.currentTime : audio.currentTime - start;
      if (clip ? at < last - .2 : at >= lasts || audio.ended) go();
      else if (clip && at >= lasts) audio.pause();
      last = at;
    }, 100);
    const hide = () => { if (document.hidden) audio.pause(); else go(); };
    document.addEventListener('visibilitychange', hide);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', hide); audio.pause(); audio.removeAttribute('src'); player.current = null; };
  }, [sound?.url, start, lasts, silent]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function SoundSheet({ sound, length, hasVideo, silent, onRestart, onSilent, onSound, onClose }: { silent: boolean; sound: Sound | null; length: number; hasVideo: boolean; onRestart: () => void; onSilent: (value: boolean) => void; onSound: (sound: Sound | null) => void; onClose: () => void }) {
  const [error, setError] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const song = (track: Track) => {
    haptic(); setError('');
    // Songs often begin quietly, so it starts a little way in.
    onSound({ track, url: mediaUrl(`stories/music/${track.id}/play`), name: track.title, seconds: track.seconds, start: track.seconds > length * 3 ? Math.round(track.seconds * .2) : 0, volume: 100, original: hasVideo ? 40 : 0 });
    onRestart();
    // Brought to our server meanwhile, so posting does not wait for it.
    void workspaceRequest(`stories/music/${track.id}/prepare`, {}).catch(reason => { if (alive.current) setError(message(reason)); });
  };
  const plays = Math.min(length, sound?.plays ?? length);
  const last = sound ? Math.max(0, sound.seconds - Math.min(plays, 1)) : 0;
  const range = sound && Math.min(sound.seconds, sound.start + plays);
  const lengths = [5, 10, 15, 30, 60].filter(value => value < length - .5 && sound && value < sound.seconds);
  if (!sound) return <div className="st-sheet st-audio-page"><MusicList onPick={song} onListening={onSilent} onClose={onClose}>{error && <p className="st-error" role="alert">{error}</p>}</MusicList></div>;
  return <><button type="button" className={`st-shade st-clear`} aria-label="Close sound" onClick={onClose} />
    <div className="st-sheet st-liquid"><header className="st-head"><h2>Sound</h2><button type="button" className="st-icon" aria-label="Close panel" onClick={onClose}><X size={20} /></button></header><div className="st-sheet-body">
      <><div className="st-sound"><Cover src={sound.track.image} size={44} /><strong dir="auto">{sound.name}<small dir="auto">{sound.track.artist}</small></strong><button type="button" className="st-icon" aria-label={silent ? 'Play' : 'Pause'} onClick={() => { haptic(); onSilent(!silent); }}>{silent ? <Play size={22} fill="currentColor" /> : <Pause size={22} fill="currentColor" />}</button><button type="button" className="st-icon" aria-label="Remove sound" onClick={() => { haptic(); onSilent(false); onSound(null); }}><Trash2 size={20} /></button></div>
          {sound.seconds > plays && <label className="st-slider"><span>Part that plays <b>{time(sound.start)} – {time(range!)}</b></span><input type="range" min={0} max={last} step={.5} value={sound.start} onChange={event => onSound({ ...sound, start: Number(event.target.value) })} /></label>}
          {lengths.length > 0 && <div className="st-field"><h3>How long it plays</h3><div className="st-chips">{[...lengths, 0].map(value => <button key={value} type="button" className="st-chip" aria-pressed={(sound.plays ?? 0) === value} onClick={() => { haptic(); onSound({ ...sound, plays: value || undefined }); onRestart(); }}>{value ? `${value} s` : hasVideo ? 'Whole video' : `${Math.round(Math.min(length, sound.seconds))} s`}</button>)}</div></div>}
          <label className="st-slider"><span>Music <b>{sound.volume}%</b></span><input type="range" min={0} max={100} step={5} value={sound.volume} onChange={event => onSound({ ...sound, volume: Number(event.target.value) })} /></label>
          {hasVideo && <label className="st-slider"><span>Video sound <b>{sound.original}%</b></span><input type="range" min={0} max={100} step={5} value={sound.original} onChange={event => onSound({ ...sound, original: Number(event.target.value) })} /></label>}
          <button type="button" className="st-primary" onClick={() => { onSilent(false); onClose(); }}>Done</button></>
      {error && <p className="st-error" role="alert">{error}</p>}
    </div></div></>;
}
