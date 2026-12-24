import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import { SoundTrimmer } from './SoundTrimmer';
import { Cover, MusicList, type Track } from './StoryMusic';
import { mediaUrl, message } from './stories';

/** A song from the library beside the story. "start" is where it begins and "plays" how long it lasts, in seconds. */
export type Sound = { track: Track; plays?: number; url: string; name: string; seconds: number; start: number; volume: number; original: number };
/** Same limits as App\Support\StoryMedia: a photo or text with a song stays 15 seconds, or up to 30 when chosen. */
const SOUND_SECONDS = 15; export const SOUND_MAX = 30;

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

/** The sound wave of each song, as the server measured it. */
const waves = new Map<number, number[]>();
const LENGTHS = [5, 10, 15, 30];

/** Only for videos: how loud the song is beside the video's own sound. */
function Level({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <div className="st-level"><h3>{label} <b>{value}%</b></h3><div>{value ? <Volume2 size={21} aria-hidden="true" /> : <VolumeX size={21} aria-hidden="true" />}
    <input type="range" min={0} max={100} step={5} value={value} aria-label={label} style={{ '--level': value / 100 } as React.CSSProperties} onChange={event => onChange(Number(event.target.value))} /></div></div>;
}

export function SoundSheet({ sound, length, hasVideo, silent, onRestart, onSilent, onSound, onClose }: { silent: boolean; sound: Sound | null; length: number; hasVideo: boolean; onRestart: () => void; onSilent: (value: boolean) => void; onSound: (sound: Sound | null) => void; onClose: () => void }) {
  const [error, setError] = useState('');
  const [, setDrawn] = useState(0);
  const id = sound?.track.id;
  // Brought to our server meanwhile, so posting does not wait for it.
  useEffect(() => {
    if (!id || waves.has(id)) return;
    let active = true;
    workspaceRequest(`stories/music/${id}/prepare`, {}).then((data: { wave?: number[] }) => { waves.set(id, data.wave ?? []); if (active) setDrawn(id); }).catch(reason => { if (active) setError(message(reason)); });
    return () => { active = false; };
  }, [id]);

  const song = (track: Track) => {
    haptic(); setError('');
    // Songs often begin quietly, so it starts a little way in.
    onSound({ track, url: mediaUrl(`stories/music/${track.id}/play`), name: track.title, seconds: track.seconds, start: track.seconds > length * 3 ? Math.round(track.seconds * .2) : 0, plays: hasVideo ? undefined : Math.min(SOUND_SECONDS, track.seconds), volume: 100, original: hasVideo ? 40 : 0 });
    onRestart();
  };
  if (!sound) return <div className="st-sheet st-audio-page"><MusicList onPick={song} onListening={onSilent} onClose={onClose}>{error && <p className="st-error" role="alert">{error}</p>}</MusicList></div>;

  const most = Math.min(length, sound.seconds);
  const plays = Math.min(most, sound.plays ?? most);
  const set = (change: Partial<Sound>) => onSound({ ...sound, ...change });
  /** A video's song goes to its end unless a shorter part is chosen. */
  const part = (start: number, seconds: number) => { set({ start: Math.max(0, Math.min(start, sound.seconds - seconds)), plays: hasVideo && seconds >= most ? undefined : seconds }); onRestart(); };
  const lengths = LENGTHS.filter(value => value <= most); if (hasVideo && !lengths.includes(most)) lengths.push(most);
  return <><button type="button" className="st-shade st-clear" aria-label="Close sound" onClick={onClose} />
    <div className="st-sheet st-liquid st-tuner"><header className="st-head"><h2>Audio Editor</h2><button type="button" className="st-icon" aria-label="Close panel" onClick={onClose}><X size={18} /></button></header><div className="st-sheet-body">
      <div className="st-sound"><Cover src={sound.track.image} size={48} /><strong dir="auto">{sound.name}<small dir="auto">{sound.track.artist}</small></strong><button type="button" className="st-icon" aria-label={silent ? 'Play' : 'Pause'} onClick={() => { haptic(); onSilent(!silent); }}>{silent ? <Play size={22} fill="currentColor" /> : <Pause size={22} fill="currentColor" />}</button><button type="button" className="st-icon" aria-label="Remove sound" onClick={() => { haptic(); onSilent(false); onSound(null); }}><Trash2 size={20} /></button></div>
      <SoundTrimmer key={sound.track.id} wave={waves.get(sound.track.id)} seconds={sound.seconds} start={sound.start} plays={plays} onChange={start => part(start, plays)} />
      {lengths.length > 1 && <div><h3>Clip duration</h3><div className="st-segments" role="group" aria-label="Clip duration">{lengths.map(value => <button key={value} type="button" aria-pressed={Math.abs(plays - value) < .05} onClick={() => { haptic(); part(sound.start, value); }}>{LENGTHS.includes(value) ? `${value}s` : 'All'}</button>)}</div></div>}
      {hasVideo && <Level label="Music" value={sound.volume} onChange={volume => set({ volume })} />}
      {hasVideo && <Level label="Video sound" value={sound.original} onChange={original => set({ original })} />}
      {error && <p className="st-error" role="alert">{error}</p>}
      <button type="button" className="st-primary" onClick={() => { onSilent(false); onClose(); }}>Done</button>
    </div></div></>;
}
