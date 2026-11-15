import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { once } from 'node:events';

const origin = 'http://127.0.0.1:4310';
const model = 'cx/gpt-6-luna';
const serveOnly = process.argv.includes('--serve');
const password = serveOnly ? '' : readFileSync(process.argv[2], 'utf8').trim();
const server = createServer((req, res) => {
  if (req.url === '/provider/models') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ data: [{ id: model }] }));
  }
  if (req.url === '/provider/chat/completions') {
    res.setHeader('Content-Type', 'text/event-stream');
    req.resume();
    return res.end('data: {"choices":[{"delta":{"content":"Fixture response"},"finish_reason":null}]}\n\ndata: [DONE]\n\n');
  }
  const path = req.url || '/';
  if (serveOnly && !['api', '_next', 'clients-calendar', 'monthly-report', 'provider'].includes(new URL(path, origin).pathname.split('/')[1])) {
    const root = resolve('dist');
    let file;
    try { file = resolve(root, '.' + decodeURIComponent(new URL(path, origin).pathname)); }
    catch { res.writeHead(400); return res.end(); }
    if (!file.startsWith(root + '/') && file !== root) { res.writeHead(403); return res.end(); }
    if (file === root || !existsSync(file)) file = resolve(root, 'index.html');
    try {
      res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' })[extname(file)] || 'application/octet-stream');
      return res.end(readFileSync(file));
    } catch { res.writeHead(404); return res.end(); }
  }
  const report = path.startsWith('/monthly-report/');
  const port = report ? 4315 : path.startsWith('/clients-calendar/') ? 4312 : 4311;
  const upstream = request({ hostname: '127.0.0.1', port, path: report ? path.slice('/monthly-report'.length) : path,
    method: req.method, headers: req.headers }, response => {
    res.writeHead(response.statusCode, response.headers);
    response.pipe(res);
  });
  upstream.on('error', () => { res.writeHead(502); res.end(); });
  req.pipe(upstream);
});

const calendar = '/clients-calendar';
function session() {
  const cookies = new Map();
  return async (path, { method = 'GET', json, params, token, bearer } = {}) => {
    const response = await fetch(origin + path, {
      method, redirect: 'manual',
      headers: { Accept: 'application/json', Origin: origin, Cookie: [...cookies.values()].join('; '),
        ...(token ? { 'X-CSRF-TOKEN': token } : {}), ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}), ...(json ? { 'Content-Type': 'application/json' } : {}) },
      body: json ? JSON.stringify(json) : params,
    });
    for (const header of response.headers.getSetCookie()) {
      const pair = header.split(';')[0];
      cookies.set(pair.split('=')[0], pair);
    }
    return response;
  };
}
async function expect(call, path, status, options) {
  const response = await call(path, options);
  assert.equal(response.status, status, `${options?.method ?? 'GET'} ${path}`);
  return response;
}

server.listen(4310, '127.0.0.1');
await once(server, 'listening');
if (serveOnly) {
  console.log('Isolated role UI: ' + origin);
  await new Promise(resolve => server.once('close', resolve));
  process.exit(0);
}
try {
  const sessions = {};
  const chats = {};
  for (const [name, accountType, clientIds, reportIds] of [
    ['admin', 'super-admin', ['1', '2'], []],
    ['designer', 'employee', ['1'], ['report-alpha']],
    ['production', 'production', ['2'], ['report-beta']],
    ['owner', 'client', ['1'], ['report-alpha']],
    ['other-owner', 'client', ['2'], ['report-beta']],
  ]) {
    const call = sessions[name] = session();
    const { token } = await (await expect(call, calendar + '/workspace/csrf', 200)).json();
    await expect(call, calendar + '/workspace/login', 200, { method: 'POST', token,
      json: { email: `${name}@viola-fixture.test`, password } });
    const auth = await (await expect(call, calendar + '/workspace/session', 200)).json();
    assert.equal(auth.user.accountType, accountType);
    if (name === 'admin') {
      const fresh = await (await expect(call, calendar + '/workspace/csrf', 200)).json();
      await expect(call, calendar + '/clients/1/report-link', 302, { method: 'PUT', token: fresh.token, json: { report_studio_id: 'report-alpha' } });
    }
    const directory = await (await expect(call, calendar + '/workspace/clients', 200)).json();
    assert.deepEqual(directory.clients.map(client => client.id), clientIds);
    const isClient = accountType === 'client';
    await expect(call, calendar + '/spaces', isClient ? 403 : 200);
    await expect(call, calendar + '/workspace/notifications/inbox', 200);
    await expect(call, calendar + '/workspace/notes', 200);
    const { csrfToken } = await (await expect(call, '/api/auth/csrf', 200)).json();
    const login = await expect(call, '/api/auth/callback/workspace', 302, { method: 'POST',
      params: new URLSearchParams({ csrfToken, callbackUrl: origin }) });
    assert.ok(!login.headers.get('location')?.includes('error='));
    const models = await (await expect(call, '/api/models', 200)).json();
    assert.ok(models.models.some(entry => entry.modelId === model));
    await expect(call, '/api/memory', isClient ? 403 : 200);
    await expect(call, '/api/api-keys', isClient ? 403 : 200);
    if (accountType !== 'super-admin') {
      await expect(call, '/api/conversations', 403, { method: 'POST', json: { title: 'Missing business denied', modelId: model } });
      await expect(call, '/api/conversations', 403, { method: 'POST', json: { title: 'Wrong business denied', modelId: model, workspaceClientId: clientIds[0] === '1' ? '2' : '1' } });
    }
    if (!isClient) {
      const key = (await (await expect(call, '/api/api-keys', 201, { method: 'POST', json: { name: 'Isolated role check', scopes: ['chat:read', 'chat:write', 'memory:read', 'memory:write', 'mcp:use'] } })).json()).key;
      try {
        await expect(call, '/api/v1/conversations', 200, { bearer: key.value });
        await expect(session(), '/api/v1/conversations', 401, { bearer: key.value });
        if (name !== 'admin') {
          const wrong = clientIds[0] === '1' ? '2' : '1';
          await expect(call, '/api/v1/conversations', 403, { method: 'POST', bearer: key.value, json: { title: 'Unbound denied', modelId: model } });
          await expect(call, '/api/v1/conversations', 403, { method: 'POST', bearer: key.value, json: { title: 'Wrong business denied', modelId: model, workspaceClientId: wrong } });
          const created = (await (await expect(call, '/api/v1/conversations', 201, { method: 'POST', bearer: key.value, json: { title: 'Assigned business fixture', modelId: model, workspaceClientId: clientIds[0] } })).json()).conversation;
          assert.equal(created.workspaceClientId, clientIds[0]);
          await expect(call, '/api/v1/conversations/' + created.id, 200, { bearer: key.value });
          await expect(call, '/api/v1/memory?path=' + encodeURIComponent(`/clients/${wrong}/notes.md`), 403, { bearer: key.value });
          await expect(call, '/api/v1/memory', 403, { method: 'POST', bearer: key.value, json: { path: `/clients/${wrong}/notes.md`, content: 'Denied fixture', if_version: 'new' } });
          const rpc = await (await expect(call, '/mcp', 200, { method: 'POST', bearer: key.value, json: { id: 1, method: 'tools/call', params: { name: 'memory_read', arguments: { path: `/clients/${wrong}/notes.md` } } } })).json();
          assert.equal(rpc.error.message, 'Memory path unavailable.');
        }
      } finally {
        await expect(call, '/api/api-keys?id=' + encodeURIComponent(key.id), 200, { method: 'DELETE' });
      }
      await expect(call, '/api/v1/conversations', 401, { bearer: key.value });
    }
    const before = new Set((await (await expect(call, '/api/conversations', 200)).json()).conversations.map(entry => entry.id));
    const chat = await expect(call, '/api/chat', 200, { method: 'POST',
      json: { message: 'Fixture prompt', modelId: model, workspaceContext: { id: clientIds[0] } } });
    assert.match(await chat.text(), /Fixture response/);
    const conversations = await (await expect(call, '/api/conversations', 200)).json();
    const created = conversations.conversations.filter(entry => !before.has(entry.id));
    assert.equal(created.length, 1);
    chats[name] = created[0].id;
    if (accountType !== 'super-admin') {
      const report = await (await expect(call, '/monthly-report/api/scoped-reports', 200)).json();
      assert.deepEqual(report.reports.map(entry => entry.id), reportIds);
      assert.equal(report.reports[0].posts.length, 1);
      await expect(call, '/monthly-report/api/workspace', 403);
      await expect(call, '/monthly-report/api/scoped-reports', 403, { method: 'POST', json: { clientId: reportIds[0], name: 'Denied edit' } });
      await expect(call, '/monthly-report/api/workspace', 403, { method: 'POST', json: { clients: [] } });
      await expect(call, '/monthly-report/api/client-directory', 403);
      const stillScoped = await (await expect(call, '/monthly-report/api/scoped-reports', 200)).json();
      assert.deepEqual(stillScoped.reports.map(entry => entry.id), reportIds);
      await expect(call, '/monthly-report/viola-client-roster.json', 403);
      await expect(call, '/api/chat', 403, { method: 'POST',
        json: { message: 'Wrong business', modelId: model, workspaceContext: { id: clientIds[0] === '1' ? '2' : '1' } } });
    }
    console.log(`${name}: signed in; Calendar, tools, AI and reports verified`);
  }
  await expect(sessions.owner, '/api/conversations/' + chats['other-owner'], 404);
  await expect(sessions.designer, '/api/conversations/' + chats.production, 404);
  await expect(sessions.admin, '/monthly-report/api/client-directory', 200);
  const { token } = await (await expect(sessions.admin, calendar + '/workspace/csrf', 200)).json();
  const directory = await (await expect(sessions.admin, calendar + '/workspace/clients', 200)).json();
  assert.equal(directory.clients.length, 2);
  await expect(sessions.admin, calendar + '/clients/1/report-link', 302, { method: 'PUT', token, json: { report_studio_id: null } });
  assert.deepEqual((await (await expect(sessions.owner, '/monthly-report/api/scoped-reports', 200)).json()).reports, []);
  console.log('Cross-account isolation and report-link revocation verified.');
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
