const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://localhost:3000';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Local tests only');

(async () => {
  const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await fetch(base + '/api/admin/login', json(null))).status, 401);
  assert.equal((await fetch(base + '/api/track', json(null))).status, 400);
  assert.equal((await fetch(base + '/api/track', json({ key: 'link-0junk' }))).status, 400);
  assert.equal((await fetch(base + '/api/admin/login', json({ password: 'wrong' }))).status, 401);
  assert.equal((await fetch(base + '/api/profile', { method: 'PUT', body: '{}' })).status, 401);
  const login = await fetch(base + '/api/admin/login', json({ password: process.env.ADMIN_PASSWORD }));
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const profile = await (await fetch(base + '/api/profile')).json();
  assert.equal(profile.title, 'Viola Agency');
  const saved = await fetch(base + '/api/profile', { method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(profile) });
  assert.equal(saved.status, 200);
  for (const route of ['/', '/viola-logo.png', '/opengraph-image', '/icon', '/robots.txt', '/sitemap.xml']) {
    assert.equal((await fetch(base + route)).status, 200, route);
  }
  const html = await (await fetch(base)).text();
  assert(!html.includes('Shex Kitchen'));
  assert(html.includes('Viola Agency'));
  assert.equal((await fetch(base + '/admin', { headers: { Cookie: cookie }, redirect: 'manual' })).status, 200);
  assert.equal((await fetch(base + '/uploads/media/missing.png')).status, 404);
  console.log('PASS: login validation, authorization, profile save, public pages, metadata, admin, missing uploads');
})().catch(error => { console.error(error); process.exitCode = 1; });
