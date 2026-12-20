// Uploaded logos and avatars must come straight from disk and stay in the browser cache.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { workspaceGateway } = require('../../viola-ai/workspace-gateway.cjs');

(async () => {
  const code = fs.mkdtempSync(path.join(os.tmpdir(), 'gateway-images-'));
  const storage = path.join(code, 'clients__calendar/cc_mtr_1/storage/app/public');
  for (const dir of ['clients/display', 'avatars', 'private-kind']) fs.mkdirSync(path.join(storage, dir), { recursive: true });
  for (const file of ['clients/display/a.png', 'avatars/b.JPG', 'avatars/page.html', 'private-kind/c.png']) fs.writeFileSync(path.join(storage, file), 'data');
  fs.writeFileSync(path.join(storage, '../secret.png'), 'secret');
  // Nothing listens on these origins: a relayed request answers 502, a file from disk answers 200.
  const handle = workspaceGateway({ root: code, env: {
    VIOLA_WORKSPACE_ORIGIN: 'https://workspace.localhost', VIOLA_PHP_ORIGIN: 'https://127.0.0.1:9', VIOLA_BIO_ORIGIN: 'https://127.0.0.1:10',
    VIOLA_LOGO_ORIGIN: 'https://127.0.0.1:11', VIOLA_GATEWAY_KEY: 'a'.repeat(64), VIOLA_PHP_CODE_ROOT: code,
  } });
  const server = http.createServer((req, res) => void handle(req, res)).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const get = (url, headers = {}) => new Promise((resolve, reject) => http.get({ port: server.address().port, host: '127.0.0.1', path: '/clients-calendar/storage/' + url, headers: { cookie: 'session=1', ...headers } }, res => { res.resume(); res.on('end', () => resolve(res)); }).on('error', reject));
  try {
    for (const [url, type] of [['clients/display/a.png', 'image/png'], ['avatars/b.JPG', 'image/jpeg']]) {
      const res = await get(url);
      assert.equal(res.statusCode, 200, url);
      assert.equal(res.headers['content-type'], type);
      assert.equal(res.headers['cache-control'], 'private, max-age=86400, stale-while-revalidate=604800');
      assert.equal((await get(url, { 'if-none-match': res.headers.etag })).statusCode, 304);
    }
    for (const url of ['avatars/page.html', 'avatars/missing.png', 'private-kind/c.png']) assert.equal((await get(url)).statusCode, 502, url + ' still goes through PHP');
    assert.notEqual((await get('avatars/../../secret.png')).statusCode, 200, 'No path traversal');
    console.log('gateway-public-images: checks passed');
  } finally {
    server.close();
    fs.rmSync(code, { recursive: true });
  }
})().catch(error => { console.error(error); process.exit(1); });
