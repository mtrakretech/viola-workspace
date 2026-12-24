import { workspaceRequest } from '../../lib/workspace-request';
import type { Track } from './StoryMusic';

/** Song lists open at once: the last answer is shown from this device while a new one is fetched. For one person only. */
export type SongList = { tracks: Track[]; limited: boolean; at: number };
export const SAVED = ':saved';
const PLACE = 'viola.songs'; const LISTS = 14; const FRESH = 10 * 60_000;
const lists = new Map<string, SongList>();
const asking = new Map<string, Promise<SongList>>();
let owner = 0; let turn = 0;
export const shelf = { last: 'Chill' };

const write = () => { if (owner) try { localStorage.setItem(PLACE, JSON.stringify({ owner, last: shelf.last, lists: [...lists].slice(-LISTS) })); } catch { /* Full or not allowed: the lists stay for this visit. */ } };
export function forgetSongs() { turn++; owner = 0; lists.clear(); asking.clear(); shelf.last = 'Chill'; try { localStorage.removeItem(PLACE); } catch { /* Nothing was kept. */ } }
/** Says whose lists these are; another person's are removed. */
export function songsOf(person: number) {
  if (owner === person) return;
  let kept: { owner?: number; last?: string; lists?: [string, SongList][] } | null = null;
  try { kept = JSON.parse(localStorage.getItem(PLACE) ?? 'null'); } catch { /* Damaged: start again. */ }
  if (kept?.owner !== person || !Array.isArray(kept.lists)) forgetSongs();
  else { lists.clear(); kept.lists.forEach(([key, list]) => lists.set(key, list)); shelf.last = kept.last ?? 'Chill'; }
  owner = person;
}
export const songList = (key: string) => lists.get(key);
/** "limited" answers come only from the own library, so those are asked for again. */
export const isFresh = (list: SongList) => !list.limited && Date.now() - list.at < FRESH;
export function askSongs(key: string): Promise<SongList> {
  const known = asking.get(key);
  if (known) return known;
  const mine = turn;
  const load = workspaceRequest(`stories/music?${key === SAVED ? 'saved=1' : `online=1&q=${encodeURIComponent(key)}`}`).then(data => {
    const list: SongList = { tracks: data.tracks, limited: data.limited, at: Date.now() };
    if (mine === turn) { lists.delete(key); lists.set(key, list); write(); }
    return list;
  }).finally(() => { if (asking.get(key) === load) asking.delete(key); });
  asking.set(key, load);
  return load;
}
export function markSong(id: number, saved: boolean) {
  lists.forEach((list, key) => lists.set(key, { ...list, tracks: list.tracks.map(track => (track.id === id ? { ...track, saved } : track)) }));
  write();
}
/** When the editor opens: the list the song page starts with, and its first covers. */
export async function warmSongs() {
  const key = shelf.last === 'Saved' ? SAVED : shelf.last.toLowerCase(); const known = lists.get(key);
  const list = known && isFresh(known) ? known : await askSongs(key).catch(() => known);
  list?.tracks.slice(0, 9).forEach(track => { if (track.image) { const image = new Image(); image.referrerPolicy = 'no-referrer'; image.src = track.image; } });
}
