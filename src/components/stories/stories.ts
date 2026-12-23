import type { Extras } from './extras';
import type { Sound } from './StorySound';
import { BACKS, readWords } from './words';
export type Audience = { team: boolean; clients: boolean; roles: number[]; users: number[] };
export type Kind = 'photo' | 'video' | 'text';
export type Story = {
  id: number; kind: Kind; status: 'ready' | 'preparing' | 'failed'; caption: string | null; background: string | null; media: string | null; poster: string | null;
  duration_ms: number | null; created_at: string; expires_at: string; seen: boolean; emoji: string | null; clients: boolean; can_manage: boolean; can_see_viewers: boolean;
  audio: string | null; extras: Extras | null; mentions_me: boolean; answers: Record<string, number | true>;
  audience?: Audience; hidden?: boolean; views?: number; replies?: number; unread?: number;
};
export type Person = { id: number; name: string; avatar: string | null; mine: boolean; ring: [string, string] | null; stories: Story[] };
export type Feed = {
  me: { id: number; name: string; avatar: string | null };
  people: Person[];
  can: { post: boolean; photo: boolean; video: boolean; text: boolean; react: boolean; reply: boolean; video_seconds: number; video_mb: number; share: string[]; share_default: string[]; hours: number[]; custom_hours: boolean };
  settings: { photo_seconds: number; max_hours: number; emojis: string[]; ring_new: [string, string]; ring_clients: [string, string] };
};
export type Draft = { kind: Kind; file?: Blob; url?: string; caption: string; background: string; hours: number; audience: Audience; extras?: Extras; sound?: Sound };

export const mediaUrl = (path: string) => `/clients-calendar/workspace/${path}`;
export const gradient = (value: string | null) => `linear-gradient(145deg, ${(value?.startsWith('T') ? BACKS[readWords(value)?.back ?? 0] : value) || BACKS[0]})`;
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const message = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Please try again.');

export function ago(iso: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));
  return minutes < 1 ? 'now' : minutes < 60 ? `${minutes}m` : minutes < 1440 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / 1440)}d`;
}
export function hoursLabel(hours: number) {
  return hours % 24 === 0 && hours > 24 ? `${hours / 24} days` : `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}
export function clock(ms: number) {
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
export const mediaSize = (item: HTMLImageElement | HTMLVideoElement) => (item instanceof HTMLVideoElement ? [item.videoWidth, item.videoHeight] : [item.naturalWidth, item.naturalHeight]);
/** Tall pictures fill the 9:16 frame; wide ones are shown whole. */
export function fitMedia(event: { currentTarget: HTMLImageElement | HTMLVideoElement }) {
  const item = event.currentTarget;
  const [width, height] = mediaSize(item);
  item.style.objectFit = width / height < .8 ? 'cover' : 'contain';
}
export function burst(from: HTMLElement | null, emoji: string) {
  if (!from || calm()) return;
  for (let index = 0; index < 7; index++) {
    const heart = document.createElement('span');
    heart.textContent = emoji; heart.className = 'st-heart'; heart.style.fontSize = `${20 + Math.random() * 18}px`;
    from.append(heart);
    const x = (Math.random() - .5) * 90;
    heart.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 0 }, { transform: `translate(${x * .5}px,-60px) scale(1.15)`, opacity: 1, offset: .3 }, { transform: `translate(${x}px,${-170 - Math.random() * 120}px) scale(.8) rotate(${x / 3}deg)`, opacity: 0 }], { duration: 1000 + Math.random() * 500, delay: index * 60, easing: 'ease-out', fill: 'backwards' }).onfinish = () => heart.remove();
  }
}
/** One big emoji lands (where the finger was, or in the middle), bounces and rises, with small ones after it. */
export function cheer(stage: HTMLElement | null, emoji: string, point?: { x: number; y: number }) {
  const frame = stage?.querySelector<HTMLElement>('.st-frame');
  if (!frame || calm()) return;
  const area = frame.getBoundingClientRect();
  const x = point ? point.x - area.x : area.width / 2; const y = point ? point.y - area.y : area.height / 2;
  const add = (size: number, frames: Keyframe[], timing: KeyframeAnimationOptions) => {
    const item = document.createElement('span');
    item.textContent = emoji; item.className = 'st-cheer'; item.setAttribute('aria-hidden', 'true');
    Object.assign(item.style, { left: `${x}px`, top: `${y}px`, fontSize: `${size}px` });
    frame.append(item);
    item.animate(frames.map(step => ({ ...step, transform: `translate(-50%,-50%) ${step.transform}` })), { fill: 'both', ...timing }).onfinish = () => item.remove();
  };
  const tilt = (Math.random() - .5) * 30;
  add(104, [
    { transform: `scale(0) rotate(${tilt * 2}deg)`, opacity: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
    { transform: `scale(1.25) rotate(${tilt}deg)`, opacity: 1, offset: .16, easing: 'ease-in-out' },
    { transform: `scale(.92) rotate(${tilt}deg)`, opacity: 1, offset: .26, easing: 'ease-in-out' },
    { transform: `scale(1) rotate(${tilt}deg)`, opacity: 1, offset: .36 },
    { transform: `scale(1) rotate(${tilt}deg)`, opacity: 1, offset: .58, easing: 'cubic-bezier(.5,0,.9,.5)' },
    { transform: `translateY(${-Math.min(y, 340)}px) scale(.7) rotate(${tilt / 2}deg)`, opacity: 0 },
  ], { duration: 1150 });
  for (let index = 0; index < 8; index++) {
    const side = (Math.random() - .5) * 210; const rise = 130 + Math.random() * 190;
    add(18 + Math.random() * 18, [
      { transform: 'scale(.2)', opacity: 0 },
      { transform: `translate(${side * .55}px,${-rise * .35}px) scale(1.1) rotate(${side / 8}deg)`, opacity: 1, offset: .3 },
      { transform: `translate(${side}px,${-rise}px) scale(.7) rotate(${side / 4}deg)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 500, delay: 170 + index * 35, easing: 'ease-out' });
  }
}
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}
