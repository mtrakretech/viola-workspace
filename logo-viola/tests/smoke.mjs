import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const origin = process.env.SMOKE_URL || 'http://127.0.0.1:3000';
const password = process.env.SMOKE_ADMIN_PASSWORD;
if (!password) throw new Error('Set SMOKE_ADMIN_PASSWORD for the smoke check');
const call = async (path, options = {}, cookie = '') => {
  const response = await fetch(new URL(path, origin), { ...options, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...options.headers } });
  return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] || '' };
};

const health = await call('/api/health');
assert.equal(health.body.database, true);
const login = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin', password }) });
assert.equal(login.status, 200);
assert.ok(login.cookie.startsWith('viola_session='));
const restored = await call('/api/auth/session', {}, login.cookie);
assert.equal(restored.body.admin.email, 'admin');
const slug = `smoke-${crypto.randomBytes(5).toString('hex')}`;
const create = await call('/api/admin/form-links', { method: 'POST', body: JSON.stringify({ label: 'Temporary smoke check', slug, pin: '123456' }) }, login.cookie);
assert.equal(create.status, 201);
const token = create.body.token;
try {
  assert.equal((await call(`/api/form-drafts/${slug}`)).status, 403);
  const edit = await call(`/api/admin/form-links/${token}`, { method: 'PATCH', body: JSON.stringify({ label: 'Edited smoke check', slug, pin: '654321' }) }, login.cookie);
  assert.equal(edit.status, 200);
  assert.equal(edit.body.link.label, 'Edited smoke check');
  assert.equal((await call(`/api/form-access/${slug}/unlock`, { method: 'POST', body: JSON.stringify({ pin: '123456' }) })).status, 401);
  const unlock = await call(`/api/form-access/${slug}/unlock`, { method: 'POST', body: JSON.stringify({ pin: '654321' }) });
  assert.equal(unlock.status, 200);
  const draft = await call(`/api/form-drafts/${slug}`, { method: 'PUT', body: JSON.stringify({ data: { brandNameEnglish: 'Temporary draft' } }) }, unlock.cookie);
  assert.equal(draft.status, 200);
  assert.equal((await call(`/api/form-drafts/${slug}`, {}, unlock.cookie)).body.draft.brandNameEnglish, 'Temporary draft');
  const invalidGender = await call('/api/submissions', { method: 'POST', body: JSON.stringify({ data: { brandNameEnglish: 'Temporary', fullName: 'Test', email: 'test@example.com', audienceGender: 'Unknown' } }) }, unlock.cookie);
  assert.equal(invalidGender.status, 422);
  assert.equal((await call(`/api/form-access/${slug}/logout`, { method: 'POST' }, unlock.cookie)).status, 200);
  assert.equal((await call(`/api/form-access/${slug}/status`, {}, unlock.cookie)).body.unlocked, false);
  assert.equal((await call(`/api/form-drafts/${slug}`, {}, unlock.cookie)).status, 403);
  assert.equal((await call('/api/auth/session', {}, login.cookie)).body.admin.email, 'admin');
  const resumed = await call(`/api/form-access/${slug}/unlock`, { method: 'POST', body: JSON.stringify({ pin: '654321' }) });
  assert.equal(resumed.status, 200);
  assert.equal((await call(`/api/form-drafts/${slug}`, {}, resumed.cookie)).body.draft.brandNameEnglish, 'Temporary draft');
  assert.equal((await call(`/api/admin/form-links/${token}`, { method: 'DELETE' }, login.cookie)).status, 200);
  assert.equal((await call(`/api/form-access/${slug}/status`, {}, resumed.cookie)).body.unlocked, false);
} finally {
  const deleted = await call(`/api/admin/form-links/${token}/permanent`, { method: 'DELETE' }, login.cookie);
  assert.equal(deleted.status, 200);
}
console.log('Smoke check passed: login refresh, link edit, PIN rotation, client logout/draft resume, gender validation, revoke, delete');

const timedSlug = `smoke-expiry-${crypto.randomBytes(5).toString('hex')}`;
const pinExpiresAt = new Date(Date.now() + 12000).toISOString();
const linkExpiresAt = new Date(Date.now() + 24000).toISOString();
const timed = await call('/api/admin/form-links', { method: 'POST', body: JSON.stringify({ label: 'Temporary timed check', slug: timedSlug, pin: '123456', pinExpiresAt, linkExpiresAt }) }, login.cookie);
assert.equal(timed.status, 201);
try {
  assert.equal(timed.body.link.pin_expires_at, pinExpiresAt);
  assert.equal(timed.body.link.link_expires_at, linkExpiresAt);
  const unlocked = await call(`/api/form-access/${timedSlug}/unlock`, { method: 'POST', body: JSON.stringify({ pin: '123456' }) });
  assert.equal(unlocked.status, 200);
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, Date.parse(pinExpiresAt) - Date.now() + 1500)));
  assert.equal((await call(`/api/form-access/${timedSlug}/status`, {}, unlocked.cookie)).body.unlocked, false);
  assert.equal((await call(`/api/form-access/${timedSlug}/unlock`, { method: 'POST', body: JSON.stringify({ pin: '123456' }) })).status, 401);
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, Date.parse(linkExpiresAt) - Date.now() + 1500)));
  assert.equal((await call(`/api/form-access/${timedSlug}`)).status, 404);
  const extended = await call(`/api/admin/form-links/${timed.body.token}`, { method: 'PATCH', body: JSON.stringify({ pinExpiresAt: null, linkExpiresAt: null }) }, login.cookie);
  assert.equal(extended.status, 200);
  assert.equal(extended.body.link.pin_expires_at, null);
  let reopened;
  for (let attempt = 0; attempt < 4; attempt++) {
    reopened = await call(`/api/form-access/${timedSlug}`);
    if (reopened.status === 200) break;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  assert.equal(reopened.status, 200);
} finally {
  assert.equal((await call(`/api/admin/form-links/${timed.body.token}/permanent`, { method: 'DELETE' }, login.cookie)).status, 200);
}
console.log('Timed access check passed: expired PIN ends session, scheduled link deactivates, admin can clear deadlines');
