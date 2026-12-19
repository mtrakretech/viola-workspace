const send = (m) => new Promise((ok) => chrome.runtime.sendMessage(m, ok));
const status = document.getElementById('status');
function card(kind, title, sub, button) {
  status.innerHTML = '';
  const c = document.createElement('div'); c.className = 'card ' + kind;
  c.innerHTML = '<span class="dot"></span><div><div class="t"></div><small></small></div>';
  c.querySelector('.t').textContent = title; c.querySelector('small').textContent = sub || '';
  status.append(c);
  if (button) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = button.label; b.onclick = button.run; status.append(b); }
}
async function refresh() {
  const { data: st } = await send({ type: 'state' });
  for (const b of document.querySelectorAll('.seg button')) b.classList.toggle('on', b.dataset.s === st.server);
  card('', 'Checking…');
  const r = await send({ type: 'categories', team: st.team, fresh: true });
  if (r.ok) {
    const who = r.data.user ? r.data.user.name : 'Connected';
    card('ok', who, `${st.team ? 'Team board' : 'My board'} · ${r.data.categories.length} categories${st.last ? ` · last: ${st.last.name}` : ''}`,
      { label: 'Open Inspirations', run: () => send({ type: 'open', url: st.base + '/?tool=inspiration' }) });
  } else {
    card('bad', r.error, st.base.replace(/^https?:\/\//, ''), r.login ? { label: 'Log in to Workspace', run: () => send({ type: 'open' }) } : null);
  }
}
for (const b of document.querySelectorAll('.seg button')) b.onclick = async () => { await send({ type: 'setServer', server: b.dataset.s }); refresh(); };
refresh();
