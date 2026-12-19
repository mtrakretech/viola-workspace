const send = (m) => new Promise((ok) => chrome.runtime.sendMessage(m, ok));
const status = document.getElementById('status');
async function refresh() {
  const { data: st } = await send({ type: 'state' });
  for (const b of document.querySelectorAll('.seg button')) b.classList.toggle('on', b.dataset.s === st.server);
  status.textContent = 'Checking…';
  const r = await send({ type: 'categories', team: st.team, fresh: true });
  if (r.ok) {
    status.textContent = `Connected · ${r.data.user.name} · ${r.data.categories.length} categories${st.last ? ` · last: ${st.last.name}` : ''}`;
  } else {
    status.innerHTML = '';
    status.append(r.error);
    if (r.login) { const b = document.createElement('button'); b.textContent = 'Open Workspace to log in'; b.onclick = () => send({ type: 'openLogin' }); status.append(b); }
  }
}
for (const b of document.querySelectorAll('.seg button')) b.onclick = async () => { await send({ type: 'setServer', server: b.dataset.s }); refresh(); };
refresh();
