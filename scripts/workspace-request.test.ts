import assert from 'node:assert/strict';
import { test } from 'node:test';
import { workspaceRequest } from '../src/lib/workspace-request';

const json = (data: object, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' },
});

test('overlapping reads share a fetch but retain independent response objects', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => json({ items: [{ name: 'Original' }] }));
  const results = await Promise.all(Array.from({ length: 6 }, () => workspaceRequest('test/read')));
  assert.equal(fetch.mock.callCount(), 1);
  results[0].items[0].name = 'Changed';
  assert.equal(results[1].items[0].name, 'Original');
  await workspaceRequest('test/read');
  assert.equal(fetch.mock.callCount(), 2, 'a later read must fetch fresh data');
});

test('different queries are independent', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => json({ items: [] }));
  await Promise.all([workspaceRequest('test/read?page=1'), workspaceRequest('test/read?page=2')]);
  assert.equal(fetch.mock.callCount(), 2);
});

test('a stalled read releases its sharing slot and cannot evict a newer read', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const reads: Array<(response: Response) => void> = [];
  const fetch = t.mock.method(globalThis, 'fetch', () => new Promise<Response>(resolve => reads.push(resolve)));
  const old = workspaceRequest('test/stalled');
  t.mock.timers.tick(5000);
  const current = workspaceRequest('test/stalled');
  reads[0](json({ old: true }));
  await old;
  const concurrent = workspaceRequest('test/stalled');
  assert.equal(fetch.mock.callCount(), 2);
  reads[1](json({ current: true }));
  assert.equal((await current).current, true);
  assert.equal((await concurrent).current, true);
});

test('failed connections release the read so a later attempt can recover', async t => {
  let online = false;
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    if (!online) throw new TypeError('Failed to fetch');
    return json({ recovered: true });
  });
  const failures = await Promise.allSettled([workspaceRequest('test/offline'), workspaceRequest('test/offline')]);
  assert.ok(failures.every(result => result.status === 'rejected'));
  assert.equal(fetch.mock.callCount(), 1);
  online = true;
  assert.equal((await workspaceRequest('test/offline')).recovered, true);
  assert.equal(fetch.mock.callCount(), 2);
});

test('reads across a mutation do not reuse an older in-flight response', async t => {
  const reads: Array<(response: Response) => void> = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/csrf')) return json({ token: 'test-token' });
    if (init.method === 'POST') return json({ saved: true });
    return new Promise<Response>(resolve => reads.push(resolve));
  });
  const before = workspaceRequest('test/mutation');
  await workspaceRequest('test/mutation', { value: 2 });
  const after = workspaceRequest('test/mutation');
  assert.equal(reads.length, 2);
  reads[0](json({ value: 1 }));
  reads[1](json({ value: 2 }));
  assert.equal((await before).value, 1);
  assert.equal((await after).value, 2);
});

test('writes are never merged or automatically retried and keep CSRF headers', async t => {
  let writes = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/csrf')) return json({ token: 'test-token' });
    writes++;
    assert.equal(init.method, 'POST');
    assert.equal((init.headers as Record<string, string>)['X-CSRF-TOKEN'], 'test-token');
    return json({ saved: true });
  });
  await Promise.all([workspaceRequest('test/save', { value: 1 }), workspaceRequest('test/save', { value: 1 })]);
  assert.equal(writes, 2);
});

test('validation errors and status codes are preserved for every reader', async t => {
  t.mock.method(globalThis, 'fetch', async () => json({ errors: { name: ['Name is required.'] } }, 422));
  const results = await Promise.allSettled([workspaceRequest('test/validation'), workspaceRequest('test/validation')]);
  for (const result of results) {
    assert.equal(result.status, 'rejected');
    if (result.status === 'rejected') {
      assert.equal(result.reason.message, 'Name is required.');
      assert.equal(result.reason.status, 422);
    }
  }
});

test('failed CSRF reads never send writes', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => json({ message: 'Database unavailable' }, 500));
  await assert.rejects(workspaceRequest('activity/heartbeat', { active: true }), { message: 'Database unavailable', status: 500 });
  assert.equal(fetch.mock.callCount(), 1);
});

test('missing CSRF tokens never send writes', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => json({}));
  await assert.rejects(workspaceRequest('activity/heartbeat', { active: true }), /refresh your session/);
  assert.equal(fetch.mock.callCount(), 1);
});

test('a CSRF rejection refreshes the token and retries once', async t => {
  let tokens = 0; let writes = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/csrf')) {
      assert.equal(init.cache, 'no-store');
      return json({ token: `token-${++tokens}` });
    }
    writes++;
    assert.equal((init.headers as Record<string, string>)['X-CSRF-TOKEN'], `token-${writes}`);
    return writes === 1 ? json({}, 419) : json({ ok: true });
  });
  assert.equal((await workspaceRequest('activity/heartbeat', { active: true })).ok, true);
  assert.equal(writes, 2);
});

test('repeated CSRF rejection stops after one retry', async t => {
  let writes = 0;
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/csrf')) return json({ token: 'token' });
    writes++; return json({}, 419);
  });
  await assert.rejects(workspaceRequest('test/save', {}), { status: 419 });
  assert.equal(writes, 2);
});

test('server errors never replay writes', async t => {
  let writes = 0;
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/csrf')) return json({ token: 'token' });
    writes++; return json({}, 500);
  });
  await assert.rejects(workspaceRequest('test/save', {}), { status: 500 });
  assert.equal(writes, 1);
});

test('a timed-out workspace read fails and the next read can recover', async t => {
  const deadline = new AbortController();
  t.mock.method(AbortSignal, 'timeout', (ms: number) => {
    assert.equal(ms, 30000);
    return deadline.signal;
  });
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    if (++requests > 1) return json({ recovered: true });
    return new Promise<Response>((_, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)));
  });
  const failed = assert.rejects(workspaceRequest('test/timeout'), { name: 'TimeoutError' });
  deadline.abort(new DOMException('Timed out', 'TimeoutError'));
  await failed;
  assert.equal((await workspaceRequest('test/timeout')).recovered, true);
});
