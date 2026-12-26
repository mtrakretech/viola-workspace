import type { Extras } from './extras';
import type { Sound } from './StorySound';
import { BACKS, readWords } from './words';
import type { Crop, View } from './zoom';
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
export type Draft = { kind: Kind; file?: Blob; url?: string; caption: string; background: string; hours: number; audience: Audience; extras?: Extras; sound?: Sound; view?: View; crop?: Crop };

export const mediaUrl = (path: string) => `/clients-calendar/workspace/${path}`;
export const gradient = (value: string | null) => `linear-gradient(145deg, ${(value?.startsWith('T') ? BACKS[readWords(value)?.back ?? 0] : value) || BACKS[0]})`;
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Stories open and close in the middle of the screen: the page grows a touch past its size and settles, and sinks back the same way. */
export const riseStage = (stage: HTMLElement) => stage.animate([
  { transform: 'scale(.72)', borderRadius: '44px', opacity: 0 }, { opacity: 1, offset: .35 },
  { transform: 'scale(1.012)', borderRadius: '10px', offset: .72 }, { transform: 'none', opacity: 1 },
], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
export const sinkStage = (stage: HTMLElement, from = 'none') => stage.animate([
  { transform: from, opacity: 1 }, { opacity: 1, offset: .4 }, { transform: 'scale(.72)', borderRadius: '44px', opacity: 0 },
], { duration: 210, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'forwards' });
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
const even = new Map<string, number>();
/** Phones draw some emojis larger than others. Measured once, so every one gets the same visible size. */
export function evenSize(emoji: string) {
  const known = even.get(emoji);
  if (known) return known;
  let size = 1;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 80;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context) {
    context.font = '40px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(emoji, 40, 40);
    const { data } = context.getImageData(0, 0, 80, 80); let left = 80; let right = -1; let top = 80; let bottom = -1;
    for (let at = 3; at < data.length; at += 4) if (data[at] > 60) { const x = (at >> 2) % 80; const y = Math.floor((at >> 2) / 80); left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
    // The heart is the widest shape and looks heavier than a face of the same width.
    if (right > left) size = Math.min(1.3, Math.max(.65, 42 / Math.max(right - left + 1, bottom - top + 1))) * (emoji.startsWith('❤') ? .93 : 1);
  }
  even.set(emoji, size);
  return size;
}
/** Every emoji has a movement that suits it; others take turns. */
const REACTS: [RegExp, string][] = [[/^[❤💛💚💙💜🖤🤍😍🥰💕]/u, 'beat'], [/^[🔥]/u, 'flame'], [/^[👏🙌🙏]/u, 'clap'], [/^[😂🤣😆😅]/u, 'laugh'], [/^[😮😲😱🤯]/u, 'wow'], [/^[😢😭🥺😔]/u, 'cry'], [/^[👍💪👌✌👎]/u, 'swing'], [/^[🎉🎊🥳✨⭐💯]/u, 'party']];
export const reactMove = (emoji: string, index: number) => REACTS.find(([shape]) => shape.test(emoji))?.[1] ?? ['swing', 'wow', 'laugh', 'beat'][index % 4];
export function burst(from: HTMLElement | null, emoji: string) {
  if (!from || calm()) return;
  for (let index = 0; index < 7; index++) {
    const heart = document.createElement('span');
    heart.textContent = emoji; heart.className = 'st-heart'; heart.style.fontSize = `${(20 + Math.random() * 18) * evenSize(emoji)}px`;
    from.append(heart);
    const x = (Math.random() - .5) * 90;
    heart.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 0 }, { transform: `translate(${x * .5}px,-60px) scale(1.15)`, opacity: 1, offset: .3 }, { transform: `translate(${x}px,${-170 - Math.random() * 120}px) scale(.8) rotate(${x / 3}deg)`, opacity: 0 }], { duration: 1000 + Math.random() * 500, delay: index * 60, easing: 'ease-out', fill: 'backwards' }).onfinish = () => heart.remove();
  }
}
/** One big emoji lands (where the finger was, or in the middle), bounces and rises, with small ones after it. */
export function cheer(stage: HTMLElement | null, emoji: string, point?: { x: number; y: number }, from?: HTMLElement) {
  const frame = stage?.querySelector<HTMLElement>('.st-frame');
  if (!frame) return;
  const area = frame.getBoundingClientRect();
  const x = point ? point.x - area.x : area.width / 2; const y = point ? point.y - area.y : area.height / 2;
  const add = (size: number, frames: Keyframe[], timing: KeyframeAnimationOptions) => {
    const item = document.createElement('span');
    item.textContent = emoji; item.className = 'st-cheer'; item.setAttribute('aria-hidden', 'true');
    Object.assign(item.style, { left: `${x}px`, top: `${y}px`, fontSize: `${size * evenSize(emoji)}px` });
    frame.append(item);
    item.animate(frames.map(step => ({ ...step, transform: `translate(-50%,-50%) ${step.transform}` })), { fill: 'both', ...timing }).onfinish = () => item.remove();
  };
  // With less movement on the phone, it still shows that the reaction arrived.
  if (calm()) { add(104, [{ transform: 'scale(1)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .15 }, { transform: 'scale(1)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 0 }], { duration: 1000 }); return; }
  const tilt = (Math.random() - .5) * 30;
  // It leaves the button it was chosen with and flies to the middle.
  const start = from?.getBoundingClientRect();
  const away = start ? `translate(${start.x + start.width / 2 - area.x - x}px,${start.y + start.height / 2 - area.y - y}px) ` : '';
  add(104, [
    { transform: `${away}scale(${start ? .36 : 0}) rotate(${start ? 0 : tilt * 2}deg)`, opacity: start ? 1 : 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
    { transform: `translate(0,0) scale(1.25) rotate(${tilt}deg)`, opacity: 1, offset: start ? .22 : .16, easing: 'ease-in-out' },
    { transform: `scale(.92) rotate(${tilt}deg)`, opacity: 1, offset: .3, easing: 'ease-in-out' },
    { transform: `scale(1) rotate(${tilt}deg)`, opacity: 1, offset: .36 },
    { transform: `scale(1) rotate(${tilt}deg)`, opacity: 1, offset: .58, easing: 'cubic-bezier(.5,0,.9,.5)' },
    { transform: `translateY(${-Math.min(y, 340)}px) scale(.7) rotate(${tilt / 2}deg)`, opacity: 0 },
  ], { duration: start ? 1400 : 1150 });
  for (let index = 0; index < 8; index++) {
    const side = (Math.random() - .5) * 210; const rise = 130 + Math.random() * 190;
    add(18 + Math.random() * 18, [
      { transform: 'scale(.2)', opacity: 0 },
      { transform: `translate(${side * .55}px,${-rise * .35}px) scale(1.1) rotate(${side / 8}deg)`, opacity: 1, offset: .3 },
      { transform: `translate(${side}px,${-rise}px) scale(.7) rotate(${side / 4}deg)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 500, delay: (start ? 330 : 170) + index * 35, easing: 'ease-out' });
  }
}
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}
