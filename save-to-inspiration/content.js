// Save to Inspiration — hover button + category picker on every page.
(() => {
  if (window.__violaSaveToInspiration) return;
  window.__violaSaveToInspiration = true;
  // Don't run inside Workspace itself.
  if (/^(localhost:3000|workspace\.violakrd\.com)$/.test(location.host)) return;

  const MIN = 120; // px: ignore icons and avatars
  const send = (msg) => new Promise((ok) => {
    try { chrome.runtime.sendMessage(msg, (r) => ok(r || { ok: false, error: chrome.runtime.lastError?.message || 'Extension reloaded. Refresh the page.' })); }
    catch { ok({ ok: false, error: 'Extension reloaded. Refresh the page.' }); }
  });

  // ---------- UI shell (shadow DOM, so site CSS can't touch it) ----------
  const host = document.createElement('viola-save');
  host.style.cssText = 'all:initial;position:fixed;inset:0 auto auto 0;z-index:2147483647;pointer-events:none';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    *{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
    .btn{position:fixed;display:none;pointer-events:auto;align-items:stretch;height:36px;border-radius:18px;overflow:hidden;
      background:#7c3aed;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.3);font-size:14px;font-weight:600;user-select:none}
    .btn button{all:unset;cursor:pointer;display:flex;align-items:center;padding:0 14px;max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .btn button:hover{background:#6d28d9}
    .btn .more{padding:0 10px;border-left:1px solid rgba(255,255,255,.3)}
    .btn.busy{opacity:.75;pointer-events:none}
    .pick{position:fixed;display:none;pointer-events:auto;width:300px;max-height:440px;flex-direction:column;background:#18181b;color:#f4f4f5;
      border:1px solid #3f3f46;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.5);overflow:hidden;font-size:14px}
    .tabs{display:flex;gap:4px;padding:10px 10px 0}
    .tabs button{all:unset;cursor:pointer;flex:1;text-align:center;padding:7px;border-radius:10px;color:#a1a1aa;font-weight:600}
    .tabs button.on{background:#27272a;color:#fff}
    input,textarea{all:unset;display:block;margin:8px 10px 0;padding:9px 12px;background:#27272a;border-radius:10px;color:#fff;font-size:14px}
    textarea{min-height:34px;max-height:80px;white-space:pre-wrap;overflow:auto}
    input::placeholder,textarea::placeholder{color:#71717a}
    .list{flex:1;overflow:auto;margin-top:8px;padding:0 6px 8px;min-height:60px}
    .row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;border-radius:10px;cursor:pointer}
    .row:hover,.row.sel{background:#7c3aed}
    .row small{color:#a1a1aa}.row:hover small,.row.sel small{color:#ede9fe}
    .row.new{color:#c4b5fd;font-weight:600}.row.new:hover,.row.new.sel{color:#fff}
    .msg{padding:14px;color:#a1a1aa;text-align:center}
    .msg button{all:unset;cursor:pointer;display:inline-block;margin-top:8px;padding:7px 14px;border-radius:10px;background:#7c3aed;color:#fff;font-weight:600}
    .toast{position:fixed;display:none;pointer-events:auto;right:20px;bottom:20px;padding:12px 16px;border-radius:12px;background:#18181b;color:#fff;
      border:1px solid #3f3f46;box-shadow:0 8px 30px rgba(0,0,0,.4);font-size:14px;max-width:340px}
    .toast.err{border-color:#ef4444}.toast a{color:#c4b5fd;cursor:pointer;margin-left:8px;text-decoration:underline}
  </style>
  <div class="btn"><button class="main"></button><button class="more" title="Choose category">▾</button></div>
  <div class="pick">
    <div class="tabs"><button data-team="1">Team</button><button data-team="0">Mine</button></div>
    <input class="search" placeholder="Search or create category" maxlength="60">
    <div class="list"></div>
    <input class="title" placeholder="Title (optional)" maxlength="300">
    <textarea class="note" placeholder="Note (optional)" maxlength="4000" rows="1"></textarea>
    <div style="height:10px"></div>
  </div>
  <div class="toast"></div>`;
  (document.body || document.documentElement).appendChild(host);
  const $ = (s) => root.querySelector(s);
  const btn = $('.btn'), main = $('.main'), pick = $('.pick'), list = $('.list'), search = $('.search'), toastEl = $('.toast');

  let state = { team: true, last: null };
  let target = null;      // element under the pointer
  let pinned = null;      // element the picker is open for
  let cats = [], canTeam = true, selIndex = 0;

  send({ type: 'state' }).then((r) => { if (r.ok) { state = r.data; renderMain(); } });
  chrome.storage.onChanged.addListener((c) => { if (c.lastCategory || c.team || c.server) send({ type: 'state' }).then((r) => { if (r.ok) { state = r.data; renderMain(); } }); });

  function renderMain() { main.textContent = state.last ? `Save · ${state.last.name}` : 'Save'; }

  // ---------- finding media under the pointer ----------
  // Sites like Pinterest cover images with transparent layers, so look through the whole stack.
  function mediaAt(x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (host.contains(el) || el === host) return 'ui';
      if (el.tagName === 'VIDEO' || el.tagName === 'IMG') { const r = el.getBoundingClientRect(); if (r.width >= MIN && r.height >= MIN) return el; }
      if (el.tagName === 'PICTURE') { const img = el.querySelector('img'); if (img) return img; }
    }
    return null;
  }

  let raf = 0, lastXY = [0, 0];
  addEventListener('mousemove', (e) => {
    lastXY = [e.clientX, e.clientY];
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (pinned) return;
      const m = mediaAt(...lastXY);
      if (m === 'ui') return;
      if (m !== target) { target = m; place(); }
    });
  }, { passive: true, capture: true });
  addEventListener('scroll', () => { if (pinned) placePicker(); else if (target) place(); }, { passive: true, capture: true });
  addEventListener('resize', () => place(), { passive: true });

  function place() {
    if (!target || !target.isConnected) { btn.style.display = 'none'; return; }
    const r = target.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) { btn.style.display = 'none'; return; }
    btn.style.display = 'flex';
    const w = btn.offsetWidth || 120;
    btn.style.left = Math.max(4, Math.min(r.right - w - 10, innerWidth - w - 4)) + 'px';
    btn.style.top = Math.max(4, r.top + 10) + 'px';
  }

  // ---------- describing the media ----------
  function bestImageSrc(img) {
    let best = img.currentSrc || img.src, bestW = 0;
    for (const part of (img.srcset || '').split(',')) {
      const [u, d] = part.trim().split(/\s+/);
      const w = parseFloat(d) || 0;
      if (u && w > bestW) { best = u; bestW = w; }
    }
    return new URL(best, location.href).href;
  }
  function upgrade(url) {
    // Pinterest thumbnails: ask for the big version first.
    const m = url.match(/^(https:\/\/i\.pinimg\.com\/)(\d+x|\d+x\d+)(\/.*)$/);
    return m ? [`${m[1]}originals${m[3]}`, `${m[1]}736x${m[3]}`, url] : [url];
  }
  function sourceLink(el) {
    const a = el.closest('a[href]');
    if (a && /^https?:/.test(a.href) && !/^javascript:/i.test(a.getAttribute('href'))) {
      try { const u = new URL(a.href); if (u.host === location.host || /\/pin\/\d+/.test(u.pathname)) return u.href; } catch {}
    }
    return location.href;
  }
  function describe(el) {
    const r = el.getBoundingClientRect();
    const rect = { x: r.left, y: r.top, w: r.width, h: r.height, dpr: devicePixelRatio };
    const sourceUrl = sourceLink(el);
    if (el.tagName === 'VIDEO') {
      const near = el.closest('[data-test-id="pin"], article, figure') || el.parentElement;
      const posterImg = near?.querySelector('img');
      const candidates = [el.poster, posterImg && bestImageSrc(posterImg)].filter(Boolean).map((u) => new URL(u, location.href).href);
      return { kind: 'video', candidates: candidates.flatMap(upgrade), rect, sourceUrl, title: el.getAttribute('aria-label') || document.title };
    }
    return { kind: 'image', candidates: upgrade(bestImageSrc(el)), rect, sourceUrl, title: (el.alt || '').trim() || document.title };
  }

  // ---------- saving ----------
  async function doSave(el, category) {
    const info = describe(el);
    const title = $('.title').value.trim() || info.title;
    const note = $('.note').value.trim();
    closePicker();
    btn.classList.add('busy'); main.textContent = 'Saving…';
    // Hide our UI so a screen capture fallback doesn't include it.
    btn.style.visibility = 'hidden';
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const r = await send({ type: 'save', ...info, title, note, team: state.team, categoryId: category.id, categoryName: category.name });
    btn.style.visibility = ''; btn.classList.remove('busy'); renderMain();
    if (r.ok) toast(`Saved to ${r.data.category.name}${r.data.category.created ? ' (new)' : ''}`);
    else toast(r.error, true, r.login);
  }

  main.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!target) return;
    if (state.last) doSave(target, state.last); else openPicker(target);
  });
  $('.more').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (target) openPicker(target); });
  for (const b of [main, $('.more')]) b.addEventListener('mousedown', (e) => e.stopPropagation(), true);

  // ---------- picker ----------
  function placePicker() {
    if (!pinned) return;
    const r = pinned.getBoundingClientRect();
    const w = 300, h = Math.min(440, innerHeight - 16);
    let left = r.right - w - 10; if (left < 8) left = Math.min(r.left + 10, innerWidth - w - 8);
    let top = r.top + 52; if (top + h > innerHeight - 8) top = innerHeight - h - 8;
    pick.style.left = Math.max(8, left) + 'px'; pick.style.top = Math.max(8, top) + 'px';
  }
  async function openPicker(el) {
    pinned = el; target = el; place();
    pick.style.display = 'flex'; placePicker();
    search.value = ''; $('.title').value = ''; $('.note').value = '';
    setTabs();
    await loadCats(false);
    search.focus({ preventScroll: true });
  }
  function closePicker() { pick.style.display = 'none'; pinned = null; }
  function setTabs() { for (const b of root.querySelectorAll('.tabs button')) { b.classList.toggle('on', (b.dataset.team === '1') === state.team); b.style.display = (!canTeam && b.dataset.team === '1') ? 'none' : ''; } }
  for (const b of root.querySelectorAll('.tabs button')) b.addEventListener('click', async () => {
    state.team = b.dataset.team === '1'; setTabs();
    await send({ type: 'setTeam', team: state.team });
    await loadCats(false);
  });

  async function loadCats(fresh) {
    if (!cats.length) list.innerHTML = '<div class="msg">Loading…</div>';
    const r = await send({ type: 'categories', team: state.team, fresh });
    if (!r.ok) {
      cats = [];
      list.innerHTML = `<div class="msg">${esc(r.error)}${r.login ? '<br><button class="login">Open Workspace to log in</button>' : ''}</div>`;
      list.querySelector('.login')?.addEventListener('click', () => send({ type: 'openLogin' }));
      return;
    }
    cats = r.data.categories; canTeam = r.data.canUseTeam;
    if (!canTeam && state.team) { state.team = false; setTabs(); send({ type: 'setTeam', team: false }); return loadCats(fresh); }
    setTabs(); renderList();
    if (r.data.cached) send({ type: 'categories', team: state.team, fresh: true }).then((n) => { if (n.ok && pinned) { cats = n.data.categories; renderList(); } });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function rows() {
    const q = search.value.trim().toLowerCase();
    const found = cats.filter((c) => c.name.toLowerCase().includes(q));
    const out = found.map((c) => ({ ...c }));
    if (q && !cats.some((c) => c.name.toLowerCase() === q)) out.push({ create: true, name: search.value.trim().replace(/\s+/g, ' ') });
    return out;
  }
  function renderList() {
    const items = rows();
    if (selIndex >= items.length) selIndex = 0;
    if (!items.length) { list.innerHTML = '<div class="msg">No categories yet. Type a name to create one.</div>'; return; }
    list.innerHTML = items.map((c, i) => c.create
      ? `<div class="row new${i === selIndex ? ' sel' : ''}" data-i="${i}">+ Create “${esc(c.name)}”</div>`
      : `<div class="row${i === selIndex ? ' sel' : ''}" data-i="${i}"><span>${esc(c.name)}</span><small>${c.count}</small></div>`).join('');
  }
  list.addEventListener('click', (e) => {
    const row = e.target.closest('.row'); if (!row) return;
    choose(rows()[+row.dataset.i]);
  });
  function choose(c) { if (c && pinned) doSave(pinned, c.create ? { name: c.name } : { id: c.id, name: c.name }); }
  search.addEventListener('input', () => { selIndex = 0; renderList(); });
  pick.addEventListener('keydown', (e) => {
    e.stopPropagation(); // keep site shortcuts (Pinterest, YouTube) from firing while typing
    const items = rows();
    if (e.key === 'Escape') closePicker();
    else if (e.key === 'ArrowDown') { e.preventDefault(); selIndex = Math.min(items.length - 1, selIndex + 1); renderList(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selIndex = Math.max(0, selIndex - 1); renderList(); }
    else if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); choose(items[selIndex]); }
  });
  for (const t of ['keyup', 'keypress', 'input']) pick.addEventListener(t, (e) => e.stopPropagation());
  document.addEventListener('mousedown', (e) => { if (pinned && !e.composedPath().includes(host)) closePicker(); }, true);

  // ---------- toast ----------
  let toastTimer = 0;
  function toast(text, error, login) {
    toastEl.className = 'toast' + (error ? ' err' : '');
    toastEl.innerHTML = esc(text) + (login ? '<a>Log in</a>' : '');
    toastEl.querySelector('a')?.addEventListener('click', () => send({ type: 'openLogin' }));
    toastEl.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, error ? 6000 : 2500);
  }
})();
