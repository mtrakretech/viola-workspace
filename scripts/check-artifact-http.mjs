import assert from 'node:assert/strict';

const base = process.argv[2] ?? 'http://127.0.0.1:3091';
const health = await fetch(new URL('/api/health', base));
assert.equal(health.status, 200, 'AI service health');

for (const name of ['', '?name=index.html']) {
  const response = await fetch(new URL('/api/conversations/smoke-test/artifacts' + name, base));
  assert.equal(response.status, 404, 'Anonymous file list or read must be denied');
  assert.deepEqual(await response.json(), { error: 'Chat unavailable' });
}
const write = await fetch(new URL('/api/conversations/smoke-test/artifacts', base), {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'index.html', content: '<p>Test</p>' }),
});
assert.equal(write.status, 404, 'Anonymous write must be denied');
assert.deepEqual(await write.json(), { error: 'Chat unavailable' });
console.log('Passed: AI health and anonymous artifact list, read, and write denial.');
