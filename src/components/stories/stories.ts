import { BACKS, readWords } from './words';
export type Audience = { team: boolean; clients: boolean; roles: number[]; users: number[] };
export type Kind = 'photo' | 'video' | 'text';
export type Story = {
  id: number; kind: Kind; status: 'ready' | 'preparing' | 'failed'; caption: string | null; background: string | null; media: string | null; poster: string | null;
  duration_ms: number | null; created_at: string; expires_at: string; seen: boolean; emoji: string | null; clients: boolean; can_manage: boolean; can_see_viewers: boolean;
  audience?: Audience; hidden?: boolean; views?: number; replies?: number; unread?: number;
};
export type Person = { id: number; name: string; avatar: string | null; mine: boolean; ring: [string, string] | null; stories: Story[] };
export type Feed = {
  me: { id: number; name: string; avatar: string | null };
  people: Person[];
  can: { post: boolean; photo: boolean; video: boolean; text: boolean; react: boolean; reply: boolean; video_seconds: number; video_mb: number; share: string[]; share_default: string[]; hours: number[]; custom_hours: boolean };
  settings: { photo_seconds: number; max_hours: number; emojis: string[]; ring_new: [string, string]; ring_seen: string; ring_clients: [string, string] };
};
export type Draft = { kind: Kind; file?: Blob; url?: string; caption: string; background: string; hours: number; audience: Audience };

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
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}
