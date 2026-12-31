// Story files: PHP says who may watch, the gateway sends the file, and slow phones never hold up the others.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const { execFileSync } = require('node:child_process');
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; process.removeAllListeners('warning'); process.on('warning', () => {});
const { workspaceGateway } = require('../../viola-ai/workspace-gateway.cjs');

(async () => {
  const code = fs.mkdtempSync(path.join(os.tmpdir(), 'gateway-stories-'));
  const folder = path.join(code, 'clients__calendar/cc_mtr_1/storage/app/private/stories/5');
  fs.mkdirSync(folder, { recursive: true });
  const film = Buffer.alloc(8 * 1048576, 'abcdefghij');
  fs.writeFileSync(path.join(folder, 'media.mp4'), film);
  fs.writeFileSync(path.join(folder, 'poster.jpg'), 'poster');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', path.join(code, 'key'), '-out', path.join(code, 'cert')], { stdio: 'ignore' });
  const php = https.createServer({ key: fs.readFileSync(path.join(code, 'key')), cert: fs.readFileSync(path.join(code, 'cert')) }, (req, res) => {
    if (!req.headers.cookie) { res.writeHead(404).end(); return; }
    if (req.url.includes('/chats')) {
      if (req.headers['x-viola-story-file'] === '1') { assert.equal(req.headers['x-viola-again'], '1'); assert.equal(req.headers.range, undefined); res.writeHead(200, { 'x-viola-again': '1' }).end(); return; }
      assert.equal(req.headers['x-viola-again'], undefined);
      res.writeHead(req.headers.range ? 206 : 200, { 'x-range': req.headers.range || '', 'x-files': req.headers['x-viola-files'] || '' }).end('from outside'); return;
    }
    const part = /stories\/(\d+)\/(media|poster)/.exec(req.url);
    if (req.headers['x-viola-story-file'] === '1' && part) {
      assert.equal(req.headers.range, undefined);
      res.writeHead(200, { 'x-viola-story-file': part[1] === '6' ? 'stories/6/../5/media.mp4' : `stories/${part[1]}/${part[2] === 'media' ? 'media.mp4' : 'poster.jpg'}` }).end(); return;
    }
    res.end('from php');
  }).listen(0, '127.0.0.1');
  await new Promise(resolve => php.once('listening', resolve));
  const handle = workspaceGateway({ root: code, env: {
    VIOLA_WORKSPACE_ORIGIN: 'https://workspace.localhost', VIOLA_PHP_ORIGIN: `https://127.0.0.1:${php.address().port}`, VIOLA_BIO_ORIGIN: 'https://127.0.0.1:10',
    VIOLA_LOGO_ORIGIN: 'https://127.0.0.1:11', VIOLA_GATEWAY_KEY: 'a'.repeat(64), VIOLA_PHP_CODE_ROOT: code,
  } });
  const server = http.createServer((req, res) => void handle(req, res)).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const open = (url, headers = {}) => new Promise((resolve, reject) => http.get({ agent: false, port: server.address().port, host: '127.0.0.1', path: '/clients-calendar/workspace/stories/' + url, headers: { cookie: 'session=1', ...headers } }, resolve).on('error', reject));
  const get = async (url, headers) => { const res = await open(url, headers); const parts = []; for await (const part of res) parts.push(part); res.body = Buffer.concat(parts); return res; };
  try {
    const whole = await get('5/media');
    assert.equal(whole.statusCode, 200); assert.equal(whole.headers['content-type'], 'video/mp4'); assert.ok(whole.body.equals(film));
    assert.equal(whole.headers['x-viola-story-file'], undefined, 'The path stays inside');
    assert.equal(whole.headers['cache-control'], 'private, no-cache');
    for (const [range, start, end] of [['bytes=0-1', 0, 1], ['bytes=100-', 100, film.length - 1], ['bytes=-5', film.length - 5, film.length - 1], [`bytes=9-${film.length * 2}`, 9, film.length - 1]]) {
      const part = await get('5/media', { range });
      assert.equal(part.statusCode, 206, range); assert.equal(part.headers['content-range'], `bytes ${start}-${end}/${film.length}`); assert.ok(part.body.equals(film.subarray(start, end + 1)));
    }
    assert.equal((await get('5/media', { range: `bytes=${film.length}-` })).statusCode, 416);
    assert.equal((await get('5/media', { range: 'bytes=0-1', 'if-range': '"old"' })).statusCode, 200);
    assert.equal((await get('5/media', { 'if-none-match': whole.headers.etag })).statusCode, 304);
    assert.equal((await get('5/media', { cookie: '' })).statusCode, 404, 'Only people who may watch');
    assert.equal((await get('7/media')).body.toString(), 'from php', 'A file that is not here comes from PHP');
    assert.equal((await get('6/media')).body.length, 0, 'Odd names are ignored');
    // A file that only PHP can send is asked for again, with the part that the phone wanted.
    const file = (headers) => new Promise((resolve, reject) => http.get({ agent: false, port: server.address().port, host: '127.0.0.1', path: '/clients-calendar/workspace/chats/files/11111111-1111-4111-8111-111111111111', headers: { cookie: 'session=1', ...headers } }, async res => { const parts = []; for await (const part of res) parts.push(part); res.body = Buffer.concat(parts).toString(); resolve(res); }).on('error', reject));
    const later = await file({ range: 'bytes=5-9', 'x-viola-files': '2' });
    assert.equal(later.statusCode, 206); assert.equal(later.body, 'from outside'); assert.equal(later.headers['x-range'], 'bytes=5-9'); assert.equal(later.headers['x-files'], '2');
    assert.equal((await file({ 'x-viola-files': 'other' })).headers['x-files'], '', 'Only what the server knows gets through');
    // Twenty phones that stopped reading: before, eight were enough to stop the whole site.
    const slow = await Promise.all(Array.from({ length: 20 }, () => open('5/media'))); slow.forEach(res => res.pause());
    const began = Date.now(); assert.equal((await get('5/poster')).body.toString(), 'poster'); assert.ok(Date.now() - began < 1000);
    slow.forEach(res => res.destroy());
    console.log('gateway-story-files: checks passed');
  } finally {
    server.close(); server.closeAllConnections(); php.close(); php.closeAllConnections();
    fs.rmSync(code, { recursive: true });
  }
})().catch(error => { console.error(error); process.exit(1); });
