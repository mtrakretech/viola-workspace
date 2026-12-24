import type { Song } from './StoryMusic';
import type { Spot } from './useMovable';

/** What lies on top of a story. The server keeps only these shapes (app/Support/StoryExtras.php). */
export const MOVES = ['beat', 'bounce', 'spin', 'shake', 'float', 'swing'] as const;
export type Move = typeof MOVES[number];
export type Sticker = Spot & { type: 'emoji' | 'time' | 'mention' | 'poll' | 'question' | 'badge' | 'date' | 'weather' | 'countdown' | 'place' | 'link'; text: string; id?: string; user?: number; options?: string[]; key?: number;
  move?: Move; look?: number; temp?: number; icon?: string; until?: string; lat?: number; lng?: number; url?: string };
export type Line = { color: string; width: number; points: number[] };
export type Tag = { user: number; text: string };
export type Extras = { stickers?: Sticker[]; lines?: Line[]; tags?: Tag[]; from?: { id: number; name: string }; song?: Song };
export type Member = { id: number; name: string; avatar: string | null };

export const MAX_STICKERS = 20;
/** The server refuses more than 60,000 characters for everything together. */
export const MAX_DRAWING = 45_000;
export const SIZES: Record<Sticker['type'], [number, number]> = { emoji: [16, 200], time: [14, 120], mention: [12, 80], poll: [12, 32], question: [12, 32], badge: [14, 90], date: [12, 60], weather: [12, 60], countdown: [12, 32], place: [12, 60], link: [12, 60] };
export const FIRST_SIZE: Record<Sticker['type'], number> = { emoji: 72, time: 48, mention: 26, poll: 20, question: 20, badge: 36, date: 28, weather: 30, countdown: 20, place: 26, link: 26 };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = (people: string[]) => people.length ? new RegExp(`@(?:${[...people].sort((a, b) => b.length - a.length).map(escape).join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null;
/** Longest names first, so "@Ali Hassan" is never read as "@Ali". */
export function findTags(text: string, people: Member[]): Tag[] {
  const pattern = names(people.map(person => person.name));
  const found = new Set(pattern ? [...text.matchAll(pattern)].map(match => match[0].slice(1)) : []);
  return people.filter(person => found.has(person.name)).map(person => ({ user: person.id, text: person.name }));
}
/** The text cut into plain parts and "@name" parts. */
export function splitTags(text: string, tags?: Tag[]): { text: string; tag: boolean }[] {
  const pattern = tags?.length ? names(tags.map(tag => tag.text)) : null;
  if (!pattern) return [{ text, tag: false }];
  const parts: { text: string; tag: boolean }[] = []; let at = 0;
  for (const match of text.matchAll(pattern)) { if (match.index > at) parts.push({ text: text.slice(at, match.index), tag: false }); parts.push({ text: match[0], tag: true }); at = match.index + match[0].length; }
  if (at < text.length) parts.push({ text: text.slice(at), tag: false });
  return parts;
}
/** What is being typed after "@" right before the cursor. */
export const mentionQuery = (before: string) => /(?:^|[\s\n])@([^\s@]*(?: [^\s@]*)?)$/u.exec(before)?.[1] ?? null;
export const match = (people: Member[], query: string) => { const wanted = query.trim().toLowerCase(); return people.filter(person => person.name.toLowerCase().includes(wanted)).sort((a, b) => Number(b.name.toLowerCase().startsWith(wanted)) - Number(a.name.toLowerCase().startsWith(wanted))); };

/** A smooth path through the points, drawn on a 1000 × 1778 field. */
export function linePath(points: number[]) {
  if (points.length < 4) return `M${points[0]} ${points[1]}h.1`;
  let path = `M${points[0]} ${points[1]}`;
  for (let i = 2; i < points.length - 2; i += 2) path += `Q${points[i]} ${points[i + 1]} ${(points[i] + points[i + 2]) / 2} ${(points[i + 1] + points[i + 3]) / 2}`;
  return `${path}L${points[points.length - 2]} ${points[points.length - 1]}`;
}
/** Leaves out points that change nothing visible (Ramer–Douglas–Peucker). */
export function thin(points: number[], tolerance = 2): number[] {
  const last = points.length / 2 - 1;
  if (last < 2) return points;
  const keep = new Set([0, last]); const stack: [number, number][] = [[0, last]];
  while (stack.length) {
    const [a, b] = stack.pop()!; const ax = points[a * 2]; const ay = points[a * 2 + 1]; const dx = points[b * 2] - ax; const dy = points[b * 2 + 1] - ay; const length = Math.hypot(dx, dy);
    let far = tolerance; let index = 0;
    for (let i = a + 1; i < b; i++) { const px = points[i * 2] - ax; const py = points[i * 2 + 1] - ay; const distance = length ? Math.abs(px * dy - py * dx) / length : Math.hypot(px, py); if (distance > far) { far = distance; index = i; } }
    if (index) { keep.add(index); stack.push([a, index], [index, b]); }
  }
  return [...keep].sort((a, b) => a - b).flatMap(i => [points[i * 2], points[i * 2 + 1]]);
}
