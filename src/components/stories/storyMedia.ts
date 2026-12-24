import { mediaUrl, type Feed, type Story } from './stories';
import { forgetSongs, songsOf } from './songLists';

/**
 * Stories open at once: Home's feed is fetched ahead in the background and kept on this device, for this person only.
 * What is no longer in the feed (deleted, expired, not shared any more) is removed again, and everything at sign-out.
 */
const NAME = 'viola-stories-';
const VIDEO_MB = 25; const VIDEOS_MB = 80;
type Picture = { url: string; fit?: 'cover' | 'contain' };
const pictures = new Map<string, Picture>();
const films = new Map<string, string>();
const loads = new Map<string, Promise<unknown>>();
let box = ''; let round = 0; let done = '';

const store = async () => { try { return box && 'caches' in window ? await caches.open(box) : null; } catch { return null; } };
const once = <T,>(key: string, work: () => Promise<T>): Promise<T> => {
  const known = loads.get(key) as Promise<T> | undefined;
  if (known) return known;
  const load = work().finally(() => loads.delete(key));
  loads.set(key, load);
  return load;
};
export const pictureOf = (story?: Story) => (story?.status !== 'ready' ? null : story.kind === 'photo' ? story.media : story.kind === 'video' ? story.poster : null);
const filmOf = (story?: Story) => (story?.status === 'ready' && story.kind === 'video' ? story.media : null);
export const readyPicture = (story?: Story) => { const path = pictureOf(story); return path ? pictures.get(path) : undefined; };
export const readyFilm = (story?: Story) => { const path = filmOf(story); return path ? films.get(path) : undefined; };

/** Downloads a file into the store, at most once at a time. False when it is too large for now. */
const stash = (path: string, limit = Infinity, quiet = true) => once(`stash ${path}`, async () => {
  const cache = await store(); const address = mediaUrl(path);
  if (!cache) return 0;
  const kept = await cache.match(address);
  if (kept) return Number(kept.headers.get('content-length')) || 0;
  const stop = new AbortController();
  const response = await fetch(address, { signal: stop.signal, priority: quiet ? 'low' : 'auto' } as RequestInit);
  const size = Number(response.headers.get('content-length')) || 0;
  if (response.status !== 200 || size > limit) { stop.abort(); return -1; }
  await cache.put(address, response);
  return size;
});
const blobOf = async (path: string, keep: boolean) => {
  const address = mediaUrl(path);
  if (keep) {
    await stash(path, Infinity, false).catch(() => {});
    const kept = await (await store())?.match(address).catch(() => undefined);
    if (kept) return kept.blob();
  }
  const response = await fetch(address);
  if (!response.ok) throw new Error('This story could not be loaded.');
  return response.blob();
};
/** The picture of a story, or the first picture of its video, already decoded. */
export function loadPicture(story: Story | undefined, keep = true): Promise<void> {
  const path = pictureOf(story);
  if (!path || pictures.has(path)) return Promise.resolve();
  return once(`picture ${path}`, async () => {
    const url = URL.createObjectURL(await blobOf(path, keep));
    try {
      const image = new Image(); image.src = url; await image.decode();
      pictures.set(path, { url, fit: image.naturalWidth / image.naturalHeight < .8 ? 'cover' : 'contain' });
    } catch (error) { URL.revokeObjectURL(url); throw error; }
  });
}
/** A whole video, only when it is already kept or small enough; otherwise it is streamed as before. */
export function loadFilm(story: Story | undefined): Promise<void> {
  const path = filmOf(story);
  if (!path || films.has(path)) return Promise.resolve();
  return once(`film ${path}`, async () => {
    if (await stash(path, VIDEO_MB * 1048576) < 0) return;
    const kept = await (await store())?.match(mediaUrl(path));
    if (kept) films.set(path, URL.createObjectURL(await kept.blob()));
  });
}
const drop = (keep: Set<string>) => {
  pictures.forEach((picture, path) => { if (!keep.has(path)) { URL.revokeObjectURL(picture.url); pictures.delete(path); } });
  films.forEach((url, path) => { if (!keep.has(path)) { URL.revokeObjectURL(url); films.delete(path); } });
};
export async function forgetStories(except = '') {
  round++; box = ''; done = ''; drop(new Set());
  if (!except) forgetSongs();
  try { for (const name of await caches.keys()) if (name.startsWith(NAME) && name !== except) await caches.delete(name); } catch { /* No store in this browser. */ }
}
/** Called whenever Home has a new feed. Cheap when nothing changed. */
export async function warmStories(feed: Feed) {
  const all = feed.people.flatMap(person => person.stories);
  const sign = `${feed.me.id}:${all.map(story => `${story.id}${story.status[0]}`).join()}`;
  if (sign === done || document.querySelector('.st-viewer')) return; // An open story still uses its files.
  songsOf(feed.me.id);
  const mine = ++round; const active = () => mine === round;
  if (box !== NAME + feed.me.id) { await forgetStories(NAME + feed.me.id); if (mine !== round - 1) return; round = mine; box = NAME + feed.me.id; }
  const wanted = new Set(all.flatMap(story => [pictureOf(story), filmOf(story)]).filter((path): path is string => Boolean(path)));
  drop(wanted);
  try {
    const cache = await store(); const addresses = new Set([...wanted].map(path => new URL(mediaUrl(path), window.location.href).href));
    if (cache) for (const request of await cache.keys()) if (!addresses.has(request.url)) await cache.delete(request);
  } catch { /* Tidied next time. */ }
  const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const slow = Boolean(line?.saveData || /2g|3g/.test(line?.effectiveType ?? ''));
  const firsts = feed.people.map(person => person.stories.find(story => !story.seen) ?? person.stories[0]).filter(Boolean);
  const rest = all.filter(story => !story.seen && !firsts.includes(story));
  // Two at a time, so Home itself stays quick. The story each circle opens with comes first, ready to draw.
  const jobs: (() => Promise<unknown>)[] = firsts.map(story => () => loadPicture(story));
  if (!slow) {
    let room = VIDEOS_MB * 1048576;
    rest.forEach(story => { const path = pictureOf(story); if (path) jobs.push(() => stash(path)); });
    [...firsts, ...rest].forEach(story => { const path = filmOf(story); if (path && !story.seen) jobs.push(async () => { if (room > 0) room -= Math.max(0, await stash(path, Math.min(room, VIDEO_MB * 1048576))); if (firsts.includes(story)) await loadFilm(story); }); });
  }
  let failed = false;
  const work = async () => { for (let job = jobs.shift(); job && active(); job = jobs.shift()) await job().catch(() => { failed = true; }); };
  await Promise.all([work(), work()]);
  if (active() && !failed) done = sign;
}
