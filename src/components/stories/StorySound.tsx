import { useEffect, useRef, useState } from 'react';
import { Mic, Music, Square, Trash2, X } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { message } from './stories';

/** A music file or a voice-over beside the story. "start" is where it begins, in seconds. */
export type Sound = { file: Blob; url: string; name: string; seconds: number; start: number; volume: number; original: number; voice: boolean };
/** Same limits as App\Support\StoryMedia. */
const MAX_MB = 20;
export const SOUND_SECONDS = 15;
const VOICE_TYPE = typeof MediaRecorder === 'undefined' ? undefined : ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(type => MediaRecorder.isTypeSupported(type));
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function soundSeconds(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(); const fail = () => { window.clearTimeout(timer); reject(new Error('This sound cannot be opened here. Try an MP3 or M4A file.')); };
    const timer = window.setTimeout(fail, 8000);
    audio.preload = 'metadata'; audio.onerror = fail;
    audio.onloadedmetadata = () => { if (Number.isFinite(audio.duration) && audio.duration >= .5) { window.clearTimeout(timer); resolve(audio.duration); } else fail(); };
    audio.src = url;
  });
}

/** Plays the chosen part while composing: beside the video, or over and over with a photo or text. */
export function useSoundPreview(sound: Sound | null, video: React.RefObject<HTMLVideoElement | null>, length: number, silent: boolean) {
  const start = sound?.start ?? 0; const volume = (sound?.volume ?? 100) / 100; const original = silent ? 0 : sound ? sound.original / 100 : 1;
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
      if (clip ? at < last - .2 : at >= length || audio.ended) go();
      last = at;
    }, 100);
    const hide = () => { if (document.hidden) audio.pause(); else go(); };
    document.addEventListener('visibilitychange', hide);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', hide); audio.pause(); audio.removeAttribute('src'); player.current = null; };
  }, [sound?.url, start, length, silent]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function SoundSheet({ sound, length, hasVideo, onRestart, onSilent, onSound, onClose }: { sound: Sound | null; length: number; hasVideo: boolean; onRestart: () => void; onSilent: (value: boolean) => void; onSound: (sound: Sound | null) => void; onClose: () => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<{ stop: (keep: boolean) => void } | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; recorder.current?.stop(false); }; }, []);

  const choose = async (file?: File) => {
    if (!file) return;
    setError(''); setReading(true);
    const url = URL.createObjectURL(file);
    try {
      if (file.size > MAX_MB * 1048576) throw new Error(`This file is larger than ${MAX_MB} MB.`);
      const seconds = await soundSeconds(url);
      if (!alive.current) { URL.revokeObjectURL(url); return; }
      haptic(); onSound({ file, url, name: file.name.replace(/\.[^.]+$/, ''), seconds, start: 0, volume: 100, original: hasVideo ? 40 : 0, voice: false });
    } catch (reason) { URL.revokeObjectURL(url); if (alive.current) setError(message(reason)); } finally { if (alive.current) setReading(false); if (picker.current) picker.current.value = ''; }
  };
  const record = async () => {
    setError(''); setReading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { stream.getTracks().forEach(track => track.stop()); return; }
      const machine = new MediaRecorder(stream, { mimeType: VOICE_TYPE, audioBitsPerSecond: 128_000 }); const parts: Blob[] = []; let keep = true;
      const began = performance.now();
      machine.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
      machine.onstop = () => {
        window.clearTimeout(limit); stream.getTracks().forEach(track => track.stop()); recorder.current = null;
        const seconds = (performance.now() - began) / 1000;
        if (alive.current) { setRecording(false); onSilent(false); }
        if (!keep || !alive.current) return;
        if (seconds < .7) { setError('That was too short. Record a little longer.'); return; }
        const file = new Blob(parts, { type: machine.mimeType.split(';')[0] }); haptic('success');
        onSound({ file, url: URL.createObjectURL(file), name: 'Voice-over', seconds, start: 0, volume: 100, original: hasVideo ? 30 : 0, voice: true });
      };
      const limit = window.setTimeout(() => machine.state !== 'inactive' && machine.stop(), length * 1000);
      recorder.current = { stop: value => { keep = value; if (machine.state !== 'inactive') machine.stop(); } };
      // The video starts again without its sound, so the voice fits the picture and is recorded alone.
      onSilent(true); onRestart(); machine.start(); haptic(); setRecording(true);
    } catch { setError('The microphone is not available. Allow it in your settings.'); } finally { if (alive.current) setReading(false); }
  };
  const last = sound ? Math.max(0, sound.seconds - Math.min(length, 1)) : 0;
  const range = sound && Math.min(sound.seconds, sound.start + length);
  return <><button type="button" className={`st-shade st-clear`} aria-label="Close sound" disabled={recording} onClick={onClose} />
    <div className="st-sheet"><header className="st-head"><h2>Sound</h2><button type="button" className="st-icon" aria-label="Close panel" disabled={recording} onClick={onClose}><X size={20} /></button></header><div className="st-sheet-body">
      <input ref={picker} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg" hidden onChange={event => void choose(event.target.files?.[0])} />
      {recording ? <button type="button" className="st-record" onClick={() => recorder.current?.stop(true)}><Square size={18} fill="currentColor" /> Stop<i style={{ animationDuration: `${length}s` }} /></button>
        : !sound ? <div className="st-kinds"><button type="button" disabled={reading} onClick={() => picker.current?.click()}><Music size={20} />{reading ? 'Opening…' : 'Music file'}</button>
          {VOICE_TYPE && <button type="button" disabled={reading} onClick={() => void record()}><Mic size={20} />Voice-over</button>}</div>
        : <><div className="st-sound"><span>{sound.voice ? <Mic size={20} /> : <Music size={20} />}</span><strong dir="auto">{sound.name}</strong><button type="button" className="st-icon" aria-label="Remove sound" onClick={() => { haptic(); onSound(null); }}><Trash2 size={20} /></button></div>
          {!sound.voice && sound.seconds > length && <label className="st-slider"><span>Part that plays <b>{time(sound.start)} – {time(range!)}</b></span><input type="range" min={0} max={last} step={.5} value={sound.start} onChange={event => onSound({ ...sound, start: Number(event.target.value) })} /></label>}
          <label className="st-slider"><span>{sound.voice ? 'Voice' : 'Music'} <b>{sound.volume}%</b></span><input type="range" min={0} max={100} step={5} value={sound.volume} onChange={event => onSound({ ...sound, volume: Number(event.target.value) })} /></label>
          {hasVideo && <label className="st-slider"><span>Video sound <b>{sound.original}%</b></span><input type="range" min={0} max={100} step={5} value={sound.original} onChange={event => onSound({ ...sound, original: Number(event.target.value) })} /></label>}
          <button type="button" className="st-primary" onClick={onClose}>Done</button></>}
      {recording && <p className="st-hint">Speak now. It stops by itself after {Math.round(length)} seconds.</p>}
      {!sound && !recording && <p className="st-hint">Use only music you are allowed to share. {hasVideo ? 'It plays with your video.' : `Up to ${SOUND_SECONDS} seconds play with your story.`}</p>}
      {error && <p className="st-error" role="alert">{error}</p>}
    </div></div></>;
}
