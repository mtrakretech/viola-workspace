import { useSyncExternalStore } from 'react';
import { isSnowModeEnabled } from './snow-mode';

type MusicStatus = 'off' | 'starting' | 'playing' | 'paused' | 'error';
let status: MusicStatus = 'off';
let player: AudioContext | null = null;
let melody: Promise<AudioBuffer> | undefined;
const listeners = new Set<() => void>();

function publish(next: MusicStatus) {
  status = next;
  listeners.forEach(notify => notify());
}

// An original, quiet music-box phrase, rendered once after the first play tap.
// The second cycle includes the previous cycle's decay for a seamless loop.
async function renderMelody() {
  const sampleRate = 22050;
  const seconds = 24;
  const renderer = new OfflineAudioContext(1, sampleRate * seconds * 2, sampleRate);
  const notes = [76, 79, 83, 79, 74, 78, 81, 78, 72, 76, 79, 83, 74, 78, 81, 86,
    76, 79, 84, 83, 74, 78, 83, 81, 72, 76, 81, 79, 74, 78, 79, 71];
  const echo = renderer.createDelay(1);
  const echoGain = renderer.createGain();
  echo.delayTime.value = 0.375;
  echoGain.gain.value = 0.18;
  echo.connect(echoGain).connect(renderer.destination);

  for (let cycle = 0; cycle < 2; cycle++) {
    notes.forEach((note, index) => {
      const start = cycle * seconds + index * 0.75;
      const frequency = 440 * 2 ** ((note - 69) / 12);
      for (const [ratio, volume, decay] of [[1, 0.055, 2.8], [2, 0.012, 1.2]]) {
        const bell = renderer.createOscillator();
        const envelope = renderer.createGain();
        bell.frequency.value = frequency * ratio;
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(volume, start + 0.018);
        envelope.gain.exponentialRampToValueAtTime(0.00001, start + decay);
        bell.connect(envelope);
        envelope.connect(renderer.destination);
        envelope.connect(echo);
        bell.start(start);
        bell.stop(start + decay);
      }
    });
  }
  const rendered = await renderer.startRendering();
  const buffer = renderer.createBuffer(1, sampleRate * seconds, sampleRate);
  buffer.copyToChannel(rendered.getChannelData(0).subarray(sampleRate * seconds), 0);
  return buffer;
}

function stopMusic(next: MusicStatus = 'off') {
  const previous = player;
  player = null;
  document.removeEventListener('visibilitychange', onVisibilityChange);
  window.removeEventListener('pagehide', onPageHide);
  window.removeEventListener('viola:snow-mode', onSnowChange);
  window.removeEventListener('storage', onSnowChange);
  if (previous) {
    previous.onstatechange = null;
    void previous.close().catch(() => {});
  }
  publish(next);
}

function onPageHide() { stopMusic(); }
function onSnowChange() { if (!isSnowModeEnabled()) stopMusic(); }
function onVisibilityChange() {
  onSnowChange();
  const current = player;
  if (!current) return;
  const transition = document.hidden ? current.suspend() : current.resume();
  void transition.catch(() => { if (player === current) stopMusic('error'); });
}

export async function setWinterMusic(enabled: boolean) {
  if (!enabled) { stopMusic(); return; }
  if (player || !isSnowModeEnabled()) return;
  let current: AudioContext | null = null;
  try {
    const Audio = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) throw new Error('Audio playback is unavailable');
    current = new Audio();
    player = current;
    publish('starting');
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('viola:snow-mode', onSnowChange);
    window.addEventListener('storage', onSnowChange);
    // Resume synchronously from the user's tap, including on iOS Safari.
    const resume = current.resume();
    melody ??= renderMelody().catch(error => { melody = undefined; throw error; });
    const [, buffer] = await Promise.all([resume, melody]);
    if (player !== current) return;
    const source = current.createBufferSource();
    const volume = current.createGain();
    source.buffer = buffer;
    source.loop = true;
    volume.gain.setValueAtTime(0, current.currentTime);
    volume.gain.linearRampToValueAtTime(0.7, current.currentTime + 0.6);
    source.connect(volume).connect(current.destination);
    source.start();
    const playingContext = current;
    current.onstatechange = () => {
      if (player === playingContext) publish(playingContext.state === 'running' ? 'playing' : 'paused');
    };
    publish(current.state === 'running' ? 'playing' : 'paused');
    if (document.hidden) onVisibilityChange();
  } catch {
    if (player === current) stopMusic('error');
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function useWinterMusic() {
  return useSyncExternalStore(subscribe, () => status, (): MusicStatus => 'off');
}

if (import.meta.hot) import.meta.hot.dispose(() => stopMusic());
