import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'viola-brief-access-'));
const session = createServer((request, response) => {
  const role = request.headers.cookie || '';
  response.setHeader('content-type', 'application/json');
  response.end(JSON.stringify({ user: role ? { id: 1, email: role + '@example.com', accountType: role, businessIds: role === 'client' || role === 'super-admin' ? [1] : [] } : null }));
});
await new Promise(resolve => session.listen(0, '127.0.0.1', resolve));
const port = 23000 + Math.floor(Math.random() * 10000);
const origin = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: String(port), DATA_DIR: dir, SEED_DEMO: 'true', WORKSPACE_PUBLIC_ORIGIN: origin, WORKSPACE_SESSION_URL: 'http://127.0.0.1:' + session.address().port }, stdio: 'pipe' });
let output = ''; server.stderr.on('data', data => output += data);
const call = (path, role, method = 'GET', body = {}) => fetch(origin + path, { method, headers: { cookie: role, origin, 'content-type': 'application/json' }, ...(['POST', 'PUT'].includes(method) ? { body: JSON.stringify(body) } : {}) });
try {
  for (let attempt = 0; ; attempt++) {
    try { if ((await fetch(origin + '/api/health')).ok) break; } catch {}
    if (attempt === 100 || server.exitCode !== null) throw new Error('Server unavailable: ' + output);
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.equal((await call('/api/admin/submissions', '')).status, 401);
  const list = await (await call('/api/admin/submissions', 'employee')).json();
  assert.equal(list.submissions.length, 1);
  const id = list.submissions[0].id;
  assert.equal((await call('/api/admin/submissions/' + id, 'employee')).status, 200);
  assert.equal((await call('/api/admin/submissions/' + id, 'client')).status, 404);
  assert.equal((await (await call('/api/admin/submissions', 'client')).json()).total, 0);
  assert.equal((await call('/api/admin/form-links', 'employee')).status, 403);
  assert.equal((await call('/api/admin/submissions', 'employee', 'POST')).status, 403);
  assert.equal((await call('/api/admin/submissions/' + id, 'employee', 'DELETE')).status, 403);
  assert.equal((await call('/api/admin/form-links', 'super-admin')).status, 200);
  assert.equal((await call('/api/admin/submissions/' + id + '/business', 'super-admin', 'PUT', { client_id: 1 })).status, 200);
  assert.equal((await (await call('/api/admin/submissions', 'client')).json()).total, 1);
  assert.equal((await call('/api/admin/submissions/' + id, 'client')).status, 200);
  assert.equal((await call('/api/admin/submissions/' + id + '/business', 'client', 'PUT', { client_id: null })).status, 403);
  assert.equal((await call('/api/admin/submissions/' + id + '/business', 'super-admin', 'PUT', { client_id: 999 })).status, 422);
  assert.equal((await call('/api/admin/submissions/' + id + '/business', 'super-admin', 'PUT', { client_id: null })).status, 200);
  assert.equal((await call('/api/admin/submissions/' + id, 'client')).status, 404);
  console.log('Workspace brief access and business revocation checks passed');
} finally {
  server.kill(); await new Promise(resolve => server.once('close', resolve));
  await new Promise(resolve => session.close(resolve));
  await rm(dir, { recursive: true, force: true });
}
