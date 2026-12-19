// Save to Inspiration — service worker.
// Talks to Workspace with the browser's own login cookies (no separate password).
const SERVERS = { local: 'http://localhost:3000', live: 'https://workspace.violakrd.com' };
const API = '/clients-calendar/workspace';
const ACCEPTED = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

async function settings() {
  const s = await chrome.storage.local.get(['server', 'team', 'lastCategory']);
  return { server: s.server || 'live', team: s.team !== false, lastCategory: s.lastCategory || {} };
}
async function base() { return SERVERS[(await settings()).server] || SERVERS.live; }

let csrf = null;
async function token(root, fresh = false) {
  if (csrf && !fresh) return csrf;
  const r = await fetch(root + API + '/csrf', { credentials: 'include', cache: 'no-store' });
  if (!r.ok) throw httpError(r.status);
  csrf = (await r.json()).token;
  return csrf;
}

function httpError(status, message) {
  const e = new Error(message || (status === 401 || status === 419 ? 'Please log in to Workspace.' : status === 403 ? 'Your account cannot save inspirations.' : `Workspace error (${status}).`));
  e.status = status;
  e.login = status === 401 || status === 419;
  return e;
}

async function api(path, { method = 'GET', body, team } = {}) {
  const root = await base();
  const url = root + API + path + (team ? (path.includes('?') ? '&' : '?') + 'team=1' : '');
  for (let attempt = 0; attempt < 3; attempt++) {
    const headers = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
    if (method !== 'GET') headers['X-CSRF-TOKEN'] = await token(root, attempt > 0);
    let r;
    try {
      r = await fetch(url, { method, body, headers, credentials: 'include', cache: 'no-store' });
    } catch (e) {
      if (attempt === 2) throw new Error('Cannot reach Workspace. Check your connection.');
      await new Promise((ok) => setTimeout(ok, 400 * (attempt + 1)));
      continue;
    }
    if (r.status === 419 && attempt === 0) continue; // stale CSRF token: fetch a new one once
    if ((r.status >= 500 || r.status === 429) && attempt < 2) { await new Promise((ok) => setTimeout(ok, 600 * (attempt + 1))); continue; }
    const json = await r.json().catch(() => ({}));
    if (!r.ok) throw httpError(r.status, json.message && r.status === 422 ? json.message : undefined);
    return json;
  }
}

// Categories: answer instantly from cache, refresh in the background.
async function categories(team, fresh) {
  const key = `cats:${(await settings()).server}:${team ? 'team' : 'mine'}`;
  const cached = (await chrome.storage.local.get(key))[key];
  const load = api('/inspiration/categories', { team }).then(async (data) => {
    await chrome.storage.local.set({ [key]: { ...data, at: Date.now() } });
    return data;
  });
  if (cached && !fresh) { load.catch(() => {}); return { ...cached, cached: true }; }
  return load;
}

// --- media → uploadable image -------------------------------------------------
async function toUploadable(blob) {
  if (ACCEPTED.includes(blob.type) && blob.size > 0) return blob;
  const bitmap = await createImageBitmap(blob); // avif, svg-less formats, etc.
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
}

async function fetchImage(url, referrer) {
  if (!url || !/^(https?:|data:image\/)/i.test(url)) return null;
  try {
    const r = await fetch(url, { credentials: 'omit', referrer: referrer || undefined, cache: 'force-cache' });
    if (!r.ok) return null;
    const blob = await r.blob();
    if (!blob.type.startsWith('image/') && !/^application\/octet-stream/.test(blob.type)) return null;
    return await toUploadable(blob);
  } catch { return null; }
}

async function captureRect(tabId, windowId, rect) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const k = rect.dpr || 1;
  const sx = Math.max(0, Math.round(rect.x * k)), sy = Math.max(0, Math.round(rect.y * k));
  const sw = Math.min(bitmap.width - sx, Math.round(rect.w * k)), sh = Math.min(bitmap.height - sy, Math.round(rect.h * k));
  if (sw < 8 || sh < 8) return null;
  const canvas = new OffscreenCanvas(sw, sh);
  canvas.getContext('2d').drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
}

async function save(msg, sender) {
  const s = await settings();
  const team = msg.team ?? s.team;
  let image = null;
  for (const candidate of msg.candidates || []) {
    image = await fetchImage(candidate, msg.pageUrl);
    if (image) break;
  }
  // Streams/blobs or blocked hosts: take a picture of what is on screen.
  if (!image && msg.rect && sender.tab) image = await captureRect(sender.tab.id, sender.tab.windowId, msg.rect).catch(() => null);
  if (!image) throw new Error('Could not read this image.');

  const form = new FormData();
  form.append('image', image, 'inspiration.' + (image.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'));
  if (msg.categoryId) form.append('category_id', msg.categoryId); else form.append('category_name', msg.categoryName);
  if (msg.title) form.append('title', msg.title.slice(0, 300));
  if (msg.note) form.append('note', msg.note.slice(0, 4000));
  if (msg.sourceUrl) form.append('source_url', msg.sourceUrl.slice(0, 2048));
  form.append('kind', msg.kind === 'video' ? 'video' : 'image');
  const result = await api('/inspiration/items', { method: 'POST', body: form, team });

  const last = { ...s.lastCategory, [`${s.server}:${team ? 'team' : 'mine'}`]: { id: result.category.id, name: result.category.name } };
  await chrome.storage.local.set({ lastCategory: last, team });
  categories(team, true).catch(() => {});
  return result;
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const run = {
    state: async () => {
      const s = await settings();
      return { server: s.server, base: SERVERS[s.server], team: s.team, last: s.lastCategory[`${s.server}:${s.team ? 'team' : 'mine'}`] || null };
    },
    categories: () => categories(msg.team, msg.fresh),
    save: () => save(msg, sender),
    setTeam: () => chrome.storage.local.set({ team: !!msg.team }),
    setServer: async () => { csrf = null; await chrome.storage.local.set({ server: msg.server }); },
    openLogin: async () => chrome.tabs.create({ url: await base() }),
  }[msg.type];
  if (!run) return false;
  Promise.resolve().then(run).then((data) => reply({ ok: true, data }), (e) => reply({ ok: false, error: e.message, login: !!e.login }));
  return true;
});
