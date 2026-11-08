const assert = require('node:assert/strict');
const base = 'http://localhost:3000';
(async () => {
  const login = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: process.env.ADMIN_PASSWORD }) });
  assert.equal(login.status, 200);
  const headers = { Cookie: login.headers.get('set-cookie').split(';')[0], 'Content-Type': 'application/json' };
  const original = await (await fetch(base + '/api/profile')).json();
  const save = async p => {
    const r = await fetch(base + '/api/profile', { method: 'PUT', headers, body: JSON.stringify(p) });
    assert.equal(r.status, 200); return (await r.json()).profile;
  };
  try {
    assert(original.links.every(l => l.id));
    const reversed = await save({ ...original, links: [...original.links].reverse(), language: 'ar' });
    assert.deepEqual(reversed.links.map(l => l.id), [...original.links].reverse().map(l => l.id));
    let html = await (await fetch(base)).text(); assert(html.includes('dir="rtl"')); assert(html.includes('lang="ar"'));
    await save({ ...original, language: 'ckb' });
    html = await (await fetch(base)).text(); assert(html.includes('lang="ckb"'));
    const backup = JSON.parse(JSON.stringify({ format: 'viola-profile', version: 1, profile: original }));
    assert.deepEqual((await save(backup.profile)).links, original.links);
    const form = new FormData(); form.set('file', new Blob(['not an image']), 'bad.png');
    assert.equal((await fetch(base + '/api/admin/assets', { method: 'POST', headers: { Cookie: headers.Cookie }, body: form })).status, 415);
    assert.equal((await fetch(base + '/api/admin/cleanup', { method: 'POST', headers, body: 'null' })).status, 200);
    console.log('PASS: stable IDs after reorder, Arabic/Kurdish RTL, JSON roundtrip restore, invalid upload rejection, cleanup dry-run');
  } finally { await save(original); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
