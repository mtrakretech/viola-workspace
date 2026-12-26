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
const quietly = new Map<string, AbortController>(); // downloads nobody is waiting for
const refused = new Set<string>(); // the phone has no room for these; asking again would download them again and again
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
/** What plays: the video, or the song beside a photo or text. */
const filmOf = (story?: Story) => (story?.status !== 'ready' ? null : story.kind === 'video' ? story.media : story.audio);
export const readyPicture = (story?: Story) => { const path = pictureOf(story); return path ? pictures.get(path) : undefined; };
export const readyFilm = (story?: Story) => { const path = filmOf(story); return path ? films.get(path) : undefined; };

/** Downloads a file into the store, at most once at a time. False when it is too large for now. */
const stash = (path: string, limit = Infinity, quiet = true) => once(`stash ${path}`, async () => {
  const cache = await store(); const address = mediaUrl(path);
  if (!cache) return 0;
  const kept = await cache.match(address);
  if (kept) return Number(kept.headers.get('content-length')) || 0;
  if (refused.has(path)) return -1;
  // The iPhone app fetched it while it was closed (native/ViolaStories.swift). In the Android app the request below is answered from the phone.
  const native = await (window as Window & { violaStory?: (path: string) => Promise<Blob | null> }).violaStory?.(path).catch(() => null);
  if (native?.size) {
    try { await cache.put(address, new Response(native, { headers: { 'content-type': native.type, 'content-length': String(native.size) } })); return native.size; } catch { /* The usual way decides. */ }
  }
  const stop = new AbortController();
  if (quiet) quietly.set(path, stop);
  try {
    const response = await fetch(address, { signal: stop.signal, priority: quiet ? 'low' : 'auto' } as RequestInit);
    const size = Number(response.headers.get('content-length')) || 0;
    if (response.status >= 429) throw new Error('Busy. The next round tries again.');
    if (response.status !== 200 || size > limit) { stop.abort(); return -1; }
    try { await cache.put(address, response); } catch (error) {
      if ((error as Error).name === 'QuotaExceededError') { refused.add(path); return -1; }
      throw error;
    }
    return size;
  } finally { if (quietly.get(path) === stop) quietly.delete(path); }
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
/** A whole video or song, only when it is already kept or small enough; otherwise it is streamed as before. */
export function loadFilm(story: Story | undefined): Promise<void> {
  const path = filmOf(story);
  if (!path || films.has(path)) return Promise.resolve();
  return once(`film ${path}`, async () => {
    if (await stash(path, VIDEO_MB * 1048576) < 0) return;
    const kept = await (await store())?.match(mediaUrl(path));
    if (kept) films.set(path, URL.createObjectURL(await kept.blob()));
  });
}
/** Someone opens a story: it gets the whole connection. What was on its way in the background goes on afterwards. */
export function hushStories(story?: Story) {
  round++;
  quietly.forEach((stop, path) => { if (path !== pictureOf(story)) stop.abort(); });
}
const drop = (keep: Set<string>) => {
  pictures.forEach((picture, path) => { if (!keep.has(path)) { URL.revokeObjectURL(picture.url); pictures.delete(path); } });
  films.forEach((url, path) => { if (!keep.has(path)) { URL.revokeObjectURL(url); films.delete(path); } });
};
export async function forgetStories(except = '') {
  round++; box = ''; done = ''; drop(new Set());
  if (!except) { forgetSongs(); void (window as Window & { violaForgetStories?: () => void }).violaForgetStories?.(); }
  try { for (const name of await caches.keys()) if (name.startsWith(NAME) && name !== except) await caches.delete(name); } catch { /* No store in this browser. */ }
}
/** Called whenever Home has a new feed. Cheap when nothing changed. */
export async function warmStories(feed: Feed) {
  const all = feed.people.flatMap(person => person.stories);
  const sign = `${feed.me.id}:${all.map(story => `${story.id}${story.status[0]}${Number(story.seen)}`).join()}`;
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
  const thin = Boolean(line?.saveData || /2g/.test(line?.effectiveType ?? '')); const slow = thin || line?.effectiveType === '3g';
  const firsts = feed.people.map(person => person.stories.find(story => !story.seen) ?? person.stories[0]).filter(Boolean);
  // Watched ones and your own too, but last: they are opened again as well, and must not start from nothing.
  const rest = all.filter(story => !firsts.includes(story)).sort((a, b) => Number(a.seen) - Number(b.seen));
  // Two at a time, so Home itself stays quick. The story each circle opens with comes first, ready to draw.
  let room = VIDEOS_MB * 1048576;
  const film = (story: Story, open: boolean) => async () => {
    const path = filmOf(story);
    if (!path || room <= 0) return;
    room -= Math.max(0, await stash(path, Math.min(room, VIDEO_MB * 1048576)));
    if (open) await loadFilm(story);
  };
  const jobs: (() => Promise<unknown>)[] = firsts.map(story => () => loadPicture(story));
  if (!thin) firsts.forEach(story => jobs.push(film(story, true)));
  if (!thin) rest.forEach(story => { const path = pictureOf(story); if (path) jobs.push(() => stash(path)); });
  if (!slow) rest.forEach(story => jobs.push(film(story, false)));
  let failed = false;
  const work = async () => { for (let job = jobs.shift(); job && active(); job = jobs.shift()) await job().catch(() => { failed = true; }); };
  await Promise.all([work(), work()]);
  if (active() && !failed) done = sign;
}
