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
  const ICON = {
    chev: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    stack: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };
  root.innerHTML = `<style>
    :host{all:initial}
    *{box-sizing:border-box;margin:0;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Arabic",sans-serif;-webkit-font-smoothing:antialiased}
    button{all:unset;cursor:pointer;box-sizing:border-box}
    /* hover bar */
    .bar{position:fixed;display:none;pointer-events:auto;gap:6px;align-items:center;opacity:0;transform:translateY(-4px);transition:opacity .14s,transform .14s}
    .bar.show{display:flex;opacity:1;transform:none}
    .cat{display:flex;align-items:center;gap:6px;height:40px;max-width:170px;padding:0 12px 0 14px;border-radius:999px;background:rgba(12,12,14,.72);
      backdrop-filter:blur(14px) saturate(1.4);-webkit-backdrop-filter:blur(14px) saturate(1.4);color:#fff;font-size:13px;font-weight:600;
      border:1px solid rgba(255,255,255,.14);box-shadow:0 4px 18px rgba(0,0,0,.28)}
    .cat span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .cat:hover{background:rgba(12,12,14,.9)}
    .save{height:40px;padding:0 18px;border-radius:999px;background:#f4e8c1;color:#111;font-size:14px;font-weight:700;display:flex;align-items:center;gap:6px;
      box-shadow:0 4px 18px rgba(0,0,0,.3);transition:transform .1s,background .15s}
    .save:hover{background:#fff3d1}.save:active{transform:scale(.96)}
    .save.done{background:#22c55e;color:#fff}
    .spin{width:14px;height:14px;border-radius:50%;border:2px solid rgba(0,0,0,.25);border-top-color:#111;animation:r .7s linear infinite}
    @keyframes r{to{transform:rotate(360deg)}}
    /* picker */
    .pick{position:fixed;display:none;pointer-events:auto;width:340px;max-height:520px;flex-direction:column;background:#0e0e10;color:#f4f4f5;
      border:1px solid #26262b;border-radius:24px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;font-size:14px;
      opacity:0;transform:scale(.97);transform-origin:top right;transition:opacity .14s,transform .14s}
    .pick.show{display:flex;opacity:1;transform:none}
    .head{display:flex;align-items:center;justify-content:space-between;padding:16px 16px 12px}
    .head h3{font-size:17px;font-weight:800;letter-spacing:-.01em}
    .x{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;color:#a1a1aa;background:#1a1a1e}.x:hover{color:#fff;background:#26262b}
    .seg{display:flex;margin:0 16px;padding:4px;border-radius:14px;background:#18181b;border:1px solid #232328}
    .seg button{flex:1;text-align:center;padding:8px 0;border-radius:10px;color:#a1a1aa;font-weight:600;font-size:13px;transition:background .15s,color .15s}
    .seg button.on{background:#f4e8c1;color:#111}
    .field{display:flex;align-items:center;gap:8px;margin:12px 16px 4px;padding:0 14px;height:44px;border-radius:14px;background:#18181b;border:1px solid #232328;color:#71717a}
    .field:focus-within{border-color:#f4e8c1;color:#f4e8c1}
    input,textarea{all:unset;flex:1;color:#fff;font-size:14px;min-width:0}
    input::placeholder,textarea::placeholder{color:#71717a}
    .label{padding:12px 20px 6px;color:#71717a;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
    .list{flex:1;overflow:auto;padding:0 8px 8px;min-height:80px;scrollbar-width:thin;scrollbar-color:#2a2a30 transparent}
    .row{display:flex;align-items:center;gap:12px;padding:8px;border-radius:16px;cursor:pointer}
    .row:hover,.row.sel{background:#1c1c21}
    .thumb{width:48px;height:48px;flex:none;border-radius:12px;background:#1f1f24 center/cover no-repeat;display:grid;place-items:center;color:#71717a;overflow:hidden}
    .meta{flex:1;min-width:0}.meta b{display:block;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .meta small{color:#71717a;font-size:12px}
    .go{opacity:0;padding:8px 14px;border-radius:999px;background:#f4e8c1;color:#111;font-weight:700;font-size:13px;transition:opacity .12s}
    .row:hover .go,.row.sel .go{opacity:1}
    .row.last .meta small::after{content:" · last used";color:#f4e8c1}
    .row.new .thumb{background:#f4e8c1;color:#111}
    .empty{padding:28px 20px;color:#a1a1aa;text-align:center;line-height:1.5}
    .empty .cta{display:inline-block;margin-top:12px;padding:10px 18px;border-radius:999px;background:#f4e8c1;color:#111;font-weight:700}
    .sk{height:64px;margin:0 0 4px;border-radius:16px;background:linear-gradient(90deg,#16161a 0%,#1e1e23 50%,#16161a 100%);background-size:200% 100%;animation:sh 1.2s infinite}
    @keyframes sh{to{background-position:-200% 0}}
    .more{border-top:1px solid #1f1f24;padding:10px 16px 14px}
    .toggle{color:#a1a1aa;font-size:13px;font-weight:600;display:flex;align-items:center;gap:6px}.toggle:hover{color:#fff}
    .extra{display:none;flex-direction:column;gap:8px;margin-top:10px}.extra.open{display:flex}
    .extra input,.extra textarea{display:block;padding:11px 14px;border-radius:12px;background:#18181b;border:1px solid #232328}
    .extra textarea{min-height:64px;resize:none}
    .extra input:focus,.extra textarea:focus{border-color:#f4e8c1}
    /* toast */
    .toast{position:fixed;left:50%;bottom:28px;display:none;pointer-events:auto;align-items:center;gap:12px;padding:8px 8px 8px 8px;border-radius:999px;
      background:#0e0e10;color:#fff;border:1px solid #26262b;box-shadow:0 16px 40px rgba(0,0,0,.5);font-size:14px;font-weight:600;max-width:440px;
      transform:translate(-50%,12px);opacity:0;transition:opacity .18s,transform .18s}
    .toast.show{display:flex;opacity:1;transform:translate(-50%,0)}
    .toast .ti{width:36px;height:36px;border-radius:50%;flex:none;background:#22c55e center/cover;display:grid;place-items:center}
    .toast.err .ti{background:#ef4444}
    .toast .tt{padding-right:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .toast a{cursor:pointer;flex:none;padding:8px 14px;border-radius:999px;background:#f4e8c1;color:#111;font-weight:700;font-size:13px}
  </style>
  <div class="bar"><button class="cat" title="Choose category"><span class="catname">Choose board</span>${ICON.chev}</button><button class="save">Save</button></div>
  <div class="pick" role="dialog" aria-label="Save to Inspiration">
    <div class="head"><h3>Save to Inspiration</h3><button class="x" title="Close">${ICON.close}</button></div>
    <div class="seg"><button data-team="1">Team board</button><button data-team="0">My board</button></div>
    <label class="field">${ICON.search}<input class="search" placeholder="Search or create a category" maxlength="60"></label>
    <div class="label">Categories</div>
    <div class="list"></div>
    <div class="more"><button class="toggle">${ICON.plus}<span>Add title or note</span></button>
      <div class="extra"><input class="title" placeholder="Title" maxlength="300"><textarea class="note" placeholder="Note" maxlength="4000"></textarea></div></div>
  </div>
  <div class="toast"><div class="ti"></div><div class="tt"></div></div>`;
  (document.body || document.documentElement).appendChild(host);
  const $ = (q) => root.querySelector(q);
  const bar = $('.bar'), saveBtn = $('.save'), catBtn = $('.cat'), catName = $('.catname');
  const pick = $('.pick'), list = $('.list'), search = $('.search'), toastEl = $('.toast');

  let state = { team: true, last: null };
  let target = null;   // media under the pointer
  let pinned = null;   // media the picker is open for
  let busy = false;
  let cats = [], canTeam = true, selIndex = 0, loadedFor = null;

  const refreshState = () => send({ type: 'state' }).then((r) => { if (r.ok) { state = r.data; renderBar(); } });
  refreshState();
  chrome.storage.onChanged.addListener((c) => { if (c.lastCategory || c.team || c.server) refreshState(); });

  function renderBar() {
    if (busy) return;
    catName.textContent = state.last ? state.last.name : 'Choose category';
    saveBtn.className = 'save'; saveBtn.textContent = 'Save';
  }

  // ---------- finding media under the pointer ----------
  // Sites like Pinterest cover images with transparent layers, so look through the whole stack.
  function mediaAt(x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el === host) return 'ui';
      if (el.tagName === 'VIDEO' || el.tagName === 'IMG') {
        const r = el.getBoundingClientRect();
        if (r.width >= MIN && r.height >= MIN && getComputedStyle(el).visibility !== 'hidden') return el;
      }
    }
    return null;
  }

  let raf = 0, xy = [0, 0];
  addEventListener('mousemove', (e) => {
    xy = [e.clientX, e.clientY];
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (pinned || busy) return;
      const m = mediaAt(xy[0], xy[1]);
      if (m === 'ui') return;
      if (m !== target) { target = m; place(); }
    });
  }, { passive: true, capture: true });
  addEventListener('scroll', () => { if (pinned) placePicker(); place(); }, { passive: true, capture: true });
  addEventListener('resize', () => { place(); placePicker(); }, { passive: true });
  document.addEventListener('mouseleave', () => { if (!pinned && !busy) { target = null; place(); } });

  function place() {
    const el = pinned || target;
    if (!el || !el.isConnected) { bar.classList.remove('show'); return; }
    const r = el.getBoundingClientRect();
    if (r.bottom < 60 || r.top > innerHeight - 20) { bar.classList.remove('show'); return; }
    bar.classList.add('show');
    const w = bar.offsetWidth || 200;
    bar.style.left = Math.max(6, Math.min(r.right - w - 10, innerWidth - w - 6)) + 'px';
    bar.style.top = Math.max(6, r.top + 10) + 'px';
  }

  // ---------- describing the media ----------
  function bestImageSrc(img) {
    let best = img.currentSrc || img.src, bestW = 0;
    for (const part of (img.srcset || '').split(',')) {
      const [u, d] = part.trim().split(/\s+/);
      const w = parseFloat(d) || 0;
      if (u && w > bestW) { best = u; bestW = w; }
    }
    return best ? new URL(best, location.href).href : '';
  }
  function upgrade(url) {
    // Pinterest thumbnails: ask for the large version first.
    const m = url.match(/^(https:\/\/i\.pinimg\.com\/)([^/]+)(\/.*)$/);
    return m && m[2] !== 'originals' ? [`${m[1]}originals${m[3]}`, `${m[1]}736x${m[3]}`, url] : [url];
  }
  function sourceLink(el) {
    const a = el.closest('a[href]');
    if (a && /^https?:/i.test(a.href)) {
      try { const u = new URL(a.href); if (u.host === location.host || /\/pin\/\d+/.test(u.pathname)) return u.href; } catch {}
    }
    return location.href;
  }
  function cleanTitle(t) { return (t || '').replace(/\s+/g, ' ').replace(/^This may contain:\s*/i, '').trim().slice(0, 300); }
  function describe(el) {
    const r = el.getBoundingClientRect();
    const rect = { x: Math.max(0, r.left), y: Math.max(0, r.top), w: Math.min(r.right, innerWidth) - Math.max(0, r.left), h: Math.min(r.bottom, innerHeight) - Math.max(0, r.top), vw: innerWidth };
    const sourceUrl = sourceLink(el);
    if (el.tagName === 'VIDEO') {
      const near = el.closest('[data-test-id="pin"], [data-grid-item], article, figure') || el.parentElement;
      const posterImg = near && near.querySelector('img');
      const candidates = [el.poster, posterImg && bestImageSrc(posterImg)].filter(Boolean).map((u) => new URL(u, location.href).href);
      return { kind: 'video', candidates: candidates.flatMap(upgrade), rect, sourceUrl, title: cleanTitle(el.getAttribute('aria-label') || posterImg?.alt) || document.title };
    }
    // Pinterest shows a poster <img> over videos: treat it as a video when one is nearby.
    const video = el.closest('[data-test-id="pin"], [data-grid-item]')?.querySelector('video');
    return { kind: video ? 'video' : 'image', candidates: upgrade(bestImageSrc(el)), rect, sourceUrl, title: cleanTitle(el.alt) || document.title };
  }

  // ---------- saving ----------
  async function doSave(el, category) {
    if (busy) return;
    const info = describe(el);
    const title = $('.title').value.trim() || info.title;
    const note = $('.note').value.trim();
    closePicker(true);
    busy = true; pinned = el;
    saveBtn.innerHTML = '<span class="spin"></span>'; catName.textContent = category.name;
    // Hide our UI so the screen-capture fallback doesn't include it.
    bar.style.visibility = 'hidden';
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const r = await send({ type: 'save', ...info, title, note, team: state.team, categoryId: category.id, categoryName: category.name });
    bar.style.visibility = '';
    busy = false; pinned = null;
    if (r.ok) {
      saveBtn.className = 'save done'; saveBtn.innerHTML = ICON.check + 'Saved';
      toast(`Saved to ${r.data.category.name}`, false, { label: 'View', url: r.data.board }, info.candidates[0]);
      setTimeout(renderBar, 1600);
    } else {
      renderBar();
      toast(r.error, true, r.login ? { label: 'Log in' } : null);
    }
    place();
  }

  saveBtn.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    const el = pinned || target; if (!el) return;
    if (state.last) doSave(el, state.last); else openPicker(el);
  });
  catBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const el = pinned || target; if (el) pinned ? closePicker() : openPicker(el); });
  for (const b of [saveBtn, catBtn]) for (const t of ['mousedown', 'pointerdown', 'mouseup', 'pointerup']) b.addEventListener(t, (e) => e.stopPropagation());

  // ---------- picker ----------
  function placePicker() {
    if (!pinned) return;
    const r = pinned.getBoundingClientRect();
    const w = 340, h = Math.min(pick.offsetHeight || 520, innerHeight - 16);
    let left = r.right - w - 10;
    if (left < 8) left = Math.min(Math.max(8, r.left + 10), innerWidth - w - 8);
    let top = Math.max(r.top, 0) + 58;
    if (top + h > innerHeight - 8) top = Math.max(8, innerHeight - h - 8);
    pick.style.left = Math.max(8, Math.min(left, innerWidth - w - 8)) + 'px';
    pick.style.top = top + 'px';
  }
  async function openPicker(el) {
    pinned = el; target = el; place();
    search.value = ''; $('.title').value = ''; $('.note').value = '';
    $('.extra').classList.remove('open');
    pick.classList.add('show'); placePicker();
    setTabs(); selIndex = 0;
    const p = loadCats(false);
    setTimeout(() => search.focus({ preventScroll: true }), 30);
    await p;
  }
  function closePicker(keepTarget) { pick.classList.remove('show'); if (!keepTarget) { pinned = null; place(); } }
  $('.x').addEventListener('click', () => closePicker());
  $('.toggle').addEventListener('click', () => { $('.extra').classList.toggle('open'); placePicker(); if ($('.extra').classList.contains('open')) $('.title').focus(); });
  function setTabs() {
    for (const b of root.querySelectorAll('.seg button')) {
      b.classList.toggle('on', (b.dataset.team === '1') === state.team);
      b.style.display = (!canTeam && b.dataset.team === '1') ? 'none' : '';
    }
  }
  for (const b of root.querySelectorAll('.seg button')) b.addEventListener('click', async () => {
    const team = b.dataset.team === '1';
    if (team === state.team) return;
    state.team = team; setTabs(); cats = []; selIndex = 0;
    await send({ type: 'setTeam', team });
    await refreshState();
    await loadCats(false);
  });

  async function loadCats(fresh) {
    const forBoard = state.team;
    if (!cats.length || loadedFor !== forBoard) list.innerHTML = '<div class="sk"></div><div class="sk"></div><div class="sk"></div>';
    const r = await send({ type: 'categories', team: forBoard, fresh });
    if (forBoard !== state.team) return;
    if (!r.ok) {
      cats = []; loadedFor = null;
      list.innerHTML = `<div class="empty">${esc(r.error)}${r.login ? '<br><button class="cta">Open Workspace to log in</button>' : ''}</div>`;
      list.querySelector('.cta')?.addEventListener('click', () => send({ type: 'open' }));
      return;
    }
    apply(r.data);
    if (r.data.cached) send({ type: 'categories', team: forBoard, fresh: true }).then((n) => { if (n.ok && pinned && forBoard === state.team) apply(n.data); });
  }
  function apply(data) {
    cats = data.categories; canTeam = data.canUseTeam; loadedFor = state.team;
    if (!canTeam && state.team) { state.team = false; send({ type: 'setTeam', team: false }).then(() => loadCats(false)); return; }
    setTabs(); renderList();
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function rows() {
    const q = search.value.trim().replace(/\s+/g, ' ');
    const ql = q.toLowerCase();
    const lastId = state.last && state.last.id;
    const found = cats.filter((c) => c.name.toLowerCase().includes(ql))
      .sort((a, b) => (b.id === lastId) - (a.id === lastId));
    if (q && !cats.some((c) => c.name.toLowerCase() === ql)) found.push({ create: true, name: q.slice(0, 60) });
    return found;
  }
  function renderList() {
    const items = rows();
    if (selIndex >= items.length) selIndex = 0;
    if (!items.length) { list.innerHTML = '<div class="empty">No categories yet.<br>Type a name above to create one.</div>'; return; }
    const lastId = state.last && state.last.id;
    list.innerHTML = items.map((c, i) => c.create
      ? `<div class="row new${i === selIndex ? ' sel' : ''}" data-i="${i}"><div class="thumb">${ICON.plus}</div><div class="meta"><b>Create “${esc(c.name)}”</b><small>New category</small></div><span class="go">Create</span></div>`
      : `<div class="row${i === selIndex ? ' sel' : ''}${c.id === lastId ? ' last' : ''}" data-i="${i}"><div class="thumb"${c.thumb ? ` style="background-image:url('${c.thumb}')"` : ''}>${c.thumb ? '' : ICON.stack}</div><div class="meta"><b>${esc(c.name)}</b><small>${c.count} idea${c.count === 1 ? '' : 's'}</small></div><span class="go">Save</span></div>`).join('');
    list.querySelector('.row.sel')?.scrollIntoView({ block: 'nearest' });
  }
  list.addEventListener('click', (e) => { const row = e.target.closest('.row'); if (row) choose(rows()[+row.dataset.i]); });
  list.addEventListener('mousemove', (e) => {
    const row = e.target.closest('.row'); if (!row || +row.dataset.i === selIndex) return;
    list.querySelector('.row.sel')?.classList.remove('sel'); row.classList.add('sel'); selIndex = +row.dataset.i;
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
  for (const t of ['keyup', 'keypress', 'input', 'wheel']) pick.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  document.addEventListener('mousedown', (e) => { if (pinned && !busy && !e.composedPath().includes(host)) closePicker(); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && pinned && !busy) closePicker(); }, true);

  // ---------- toast ----------
  let toastTimer = 0;
  function toast(text, error, action, image) {
    toastEl.className = 'toast' + (error ? ' err' : '');
    const ti = toastEl.querySelector('.ti');
    ti.style.backgroundImage = image && !error ? `url("${image.replace(/"/g, '%22')}")` : '';
    ti.innerHTML = image && !error ? '' : (error ? ICON.close : ICON.check);
    toastEl.querySelector('.tt').textContent = text;
    toastEl.querySelector('a')?.remove();
    if (action) {
      const a = document.createElement('a'); a.textContent = action.label;
      a.addEventListener('click', () => send({ type: 'open', url: action.url }));
      toastEl.append(a);
    } else toastEl.style.paddingRight = '20px';
    requestAnimationFrame(() => toastEl.classList.add('show'));
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), error ? 6000 : 3500);
  }
})();
