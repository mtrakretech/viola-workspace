import assert from 'node:assert/strict';
const base = process.env.WORKSPACE_URL || 'http://127.0.0.1:3000';
for (const route of ['/api/health', '/clients-calendar/workspace/session', '/logo-brief/api/health']) {
  const start = performance.now();
  const response = await fetch(base + route, { signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200, route);
  console.log(route, Math.round(performance.now() - start) + 'ms');
}
const html = await fetch(base + '/logo-brief/').then(r => r.text());
const asset = html.match(/src="([^"]+\.js)"/)[1];
const response = await fetch(new URL(asset, base));
assert.equal(response.status, 200);
assert.match(response.headers.get('cache-control'), /immutable/);
const cached = await fetch(new URL(asset, base), { headers: { 'If-None-Match': response.headers.get('etag'), 'Cache-Control': 'max-age=0' } });
assert.equal(cached.status, 304);
console.log('Logo asset immutable cache and conditional request passed.');
