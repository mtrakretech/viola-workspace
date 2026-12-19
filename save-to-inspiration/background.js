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
const boardKey = (server, team) => `${server}:${team ? 'team' : 'mine'}`;

let csrf = null;
async function token(root, fresh = false) {
  if (csrf && !fresh) return csrf;
  const r = await fetch(root + API + '/csrf', { credentials: 'include', cache: 'no-store' });
  if (!r.ok) throw httpError(r.status);
  csrf = (await r.json()).token;
  return csrf;
}

function httpError(status, message) {
  const e = new Error(message || (status === 401 || status === 419 ? 'Log in to Workspace first.' : status === 403 ? 'Your account can’t save to this board.' : status === 404 ? 'Not available on this Workspace yet.' : `Workspace error (${status}).`));
  e.status = status;
  e.login = status === 401 || status === 419;
  return e;
}

async function api(path, { method = 'GET', body, team, json } = {}) {
  const root = await base();
  const url = root + API + path + (team ? (path.includes('?') ? '&' : '?') + 'team=1' : '');
  for (let attempt = 0; attempt < 3; attempt++) {
    const headers = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
    if (json) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') headers['X-CSRF-TOKEN'] = await token(root, attempt > 0);
    let r;
    try {
      r = await fetch(url, { method, body: json ? JSON.stringify(json) : body, headers, credentials: 'include', cache: 'no-store' });
    } catch {
      if (attempt === 2) throw new Error('Can’t reach Workspace. Check your connection.');
      await new Promise((ok) => setTimeout(ok, 400 * (attempt + 1)));
      continue;
    }
    if (r.status === 419 && attempt === 0) continue; // stale CSRF token: get a new one once
    if ((r.status >= 500 || r.status === 429) && attempt < 2) { await new Promise((ok) => setTimeout(ok, 600 * (attempt + 1))); continue; }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw httpError(r.status, r.status === 422 && data.message ? data.message : undefined);
    return data;
  }
}

// Older Workspace servers only have the full-board API. Use it when the light API is missing.
const legacy = {};
async function withFallback(server, fast, slow) {
  if (legacy[server]) return slow();
  try { return await fast(); }
  catch (e) { if (e.status !== 404) throw e; legacy[server] = true; return slow(); }
}

async function board(team) {
  return (await api('/inspiration', { team })).board || { items: [], categories: [] };
}
function summarize(b) {
  const items = b.items || [];
  return (b.categories || []).map((c) => {
    const mine = items.filter((i) => i.clientId === c.id);
    const cover = mine.map((i) => (i.images || [])[0] || i.imageUrl).find((u) => u && !u.startsWith('data:'));
    return { id: c.id, name: c.name, count: mine.length, cover: cover || null };
  });
}

// --- category covers (Workspace images need the login cookie, so the worker fetches them) ---
const coverCache = new Map();
async function coverData(root, url) {
  if (!url) return null;
  const full = url.startsWith('/') ? root + url + (url.includes('/inspiration/images/') ? (url.includes('?') ? '&' : '?') + 'thumbnail=1' : '') : url;
  if (coverCache.has(full)) return coverCache.get(full);
  const job = (async () => {
    try {
      const r = await fetch(full, { credentials: url.startsWith('/') ? 'include' : 'omit' });
      if (!r.ok) return null;
      const bitmap = await createImageBitmap(await r.blob());
      const size = 96, k = Math.max(size / bitmap.width, size / bitmap.height);
      const canvas = new OffscreenCanvas(size, size);
      canvas.getContext('2d').drawImage(bitmap, (size - bitmap.width * k) / 2, (size - bitmap.height * k) / 2, bitmap.width * k, bitmap.height * k);
      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return 'data:image/jpeg;base64,' + btoa(bin);
    } catch { return null; }
  })();
  coverCache.set(full, job);
  return job;
}

// Categories: answer instantly from cache, refresh in the background.
async function loadCategories(team) {
  const s = await settings();
  const root = SERVERS[s.server];
  const data = await withFallback(s.server,
    () => api('/inspiration/categories', { team }),
    async () => {
      const b = await board(team);
      const canUseTeam = team ? true : await api('/inspiration', { team: true }).then(() => true, () => false);
      return { categories: summarize(b), canUseTeam };
    });
  const categories = await Promise.all(data.categories.map(async (c) => ({ ...c, thumb: await coverData(root, c.cover) })));
  const out = { categories, canUseTeam: data.canUseTeam !== false, user: data.user || null };
  await chrome.storage.local.set({ ['cats:' + boardKey(s.server, team)]: { ...out, at: Date.now() } });
  return out;
}
async function categories(team, fresh) {
  const s = await settings();
  const key = 'cats:' + boardKey(s.server, team);
  const cached = (await chrome.storage.local.get(key))[key];
  if (cached && !fresh) { loadCategories(team).catch(() => {}); return { ...cached, cached: true }; }
  return loadCategories(team);
}

// --- media → uploadable image -------------------------------------------------
async function toUploadable(blob) {
  if (ACCEPTED.includes(blob.type) && blob.size > 0) return blob;
  const bitmap = await createImageBitmap(blob); // avif and others → jpeg
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
}

async function fetchImage(url) {
  if (!url || !/^(https?:|data:image\/)/i.test(url)) return null;
  try {
    const r = await fetch(url, { credentials: 'omit', cache: 'force-cache' });
    if (!r.ok) return null;
    const blob = await r.blob();
    if (blob.size < 200) return null;
    return await toUploadable(blob);
  } catch { return null; }
}

async function captureRect(windowId, rect) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const k = bitmap.width / rect.vw;
  const sx = Math.max(0, Math.round(rect.x * k)), sy = Math.max(0, Math.round(rect.y * k));
  const sw = Math.min(bitmap.width - sx, Math.round(rect.w * k)), sh = Math.min(bitmap.height - sy, Math.round(rect.h * k));
  if (sw < 8 || sh < 8) return null;
  const canvas = new OffscreenCanvas(sw, sh);
  canvas.getContext('2d').drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
}

const newCategoryId = () => 'custom-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 16);

// Full-board save for servers without the quick-save API.
async function legacySave(msg, image, team) {
  const form = new FormData();
  form.append('image', image, 'inspiration.' + (image.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'));
  const { url } = await api('/inspiration/images', { method: 'POST', body: form, team });
  for (let attempt = 0; attempt < 4; attempt++) {
    const b = await board(team);
    const cats = b.categories || [];
    let category = msg.categoryId ? cats.find((c) => c.id === msg.categoryId) : cats.find((c) => c.name.toLowerCase() === msg.categoryName.trim().toLowerCase());
    if (msg.categoryId && !category) throw new Error('That category no longer exists.');
    const created = !category;
    if (created) {
      if (cats.length >= 40) throw new Error('You already have 40 categories.');
      category = { id: newCategoryId(), name: msg.categoryName.trim().replace(/\s+/g, ' ').slice(0, 60) };
    }
    const now = new Date().toISOString();
    const item = {
      id: 'insp_' + Date.now(), title: (msg.title || '').trim().slice(0, 300) || 'Web Resource',
      category: category.name, clientId: category.id, industryType: category.id,
      note: (msg.note || '').trim() || null, sourceUrl: msg.sourceUrl || null, images: [url],
      isPinned: false, linkPreview: msg.kind === 'video' && !!msg.sourceUrl, viewerLiked: false, likeCount: 0, createdAt: now, updatedAt: now,
    };
    const items = (b.items || []).map(({ author, ...rest }) => rest);
    const payload = { items: [item, ...items], categories: [category, ...cats.filter((c) => c.id !== category.id)] };
    if (team) payload.revision = b.revision || 0;
    try {
      await api('/inspiration', { method: 'POST', json: payload, team });
      return { ok: true, item: { id: item.id, imageUrl: url }, category: { ...category, created } };
    } catch (e) {
      if (e.status !== 409) throw e; // someone else saved at the same time: reload and retry
    }
  }
  throw new Error('The board is busy. Try again.');
}

async function save(msg, sender) {
  const s = await settings();
  const team = msg.team ?? s.team;
  let image = null;
  for (const candidate of msg.candidates || []) { image = await fetchImage(candidate); if (image) break; }
  // Streams/blobs or blocked hosts: take a picture of what is on screen.
  if (!image && msg.rect && sender.tab) image = await captureRect(sender.tab.windowId, msg.rect).catch(() => null);
  if (!image) throw new Error('Couldn’t read this image.');

  const quick = async () => {
    const form = new FormData();
    form.append('image', image, 'inspiration.' + (image.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'));
    if (msg.categoryId) form.append('category_id', msg.categoryId); else form.append('category_name', msg.categoryName);
    if (msg.title) form.append('title', msg.title.slice(0, 300));
    if (msg.note) form.append('note', msg.note.slice(0, 4000));
    if (msg.sourceUrl) form.append('source_url', msg.sourceUrl.slice(0, 2048));
    form.append('kind', msg.kind === 'video' ? 'video' : 'image');
    return api('/inspiration/items', { method: 'POST', body: form, team });
  };
  const result = await withFallback(s.server, quick, () => legacySave(msg, image, team));

  const last = { ...s.lastCategory, [boardKey(s.server, team)]: { id: result.category.id, name: result.category.name } };
  await chrome.storage.local.set({ lastCategory: last, team });
  loadCategories(team).catch(() => {});
  return { ...result, board: SERVERS[s.server] + '/?tool=inspiration' };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const run = {
    state: async () => {
      const s = await settings();
      return { server: s.server, base: SERVERS[s.server], team: s.team, last: s.lastCategory[boardKey(s.server, s.team)] || null };
    },
    categories: () => categories(msg.team, msg.fresh),
    save: () => save(msg, sender),
    setTeam: () => chrome.storage.local.set({ team: !!msg.team }),
    setServer: async () => { csrf = null; await chrome.storage.local.set({ server: msg.server }); },
    open: async () => chrome.tabs.create({ url: msg.url || await base() }),
  }[msg.type];
  if (!run) return false;
  Promise.resolve().then(run).then((data) => reply({ ok: true, data }), (e) => reply({ ok: false, error: e.message, login: !!e.login }));
  return true;
});
