import assert from 'node:assert/strict';
import { test } from 'node:test';

const tick = () => new Promise<void>(resolve => setImmediate(resolve));

for (const [file, name, limit] of [
  ['../src/lib/imageQueue', 'acquireImageSlot', 4],
  ['../clients__calendar/cc_mtr_1/resources/js/lib/mediaQueue', 'acquireMediaSlot', 3],
] as const) test(`${name} limits both simultaneous loads and starts per second`, async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const acquire: () => Promise<() => void> = (await import(file))[name];
  const starts: number[] = [];
  let active = 0, peak = 0;
  for (let i = 0; i < 60; i++) void acquire().then(release => {
    starts.push(Date.now());
    peak = Math.max(peak, ++active);
    setTimeout(() => { active--; release(); release(); }, 20); // quick images, released twice
  });
  for (let i = 0; i < 1500; i++) { await tick(); t.mock.timers.tick(10); }
  assert.equal(starts.length, 60, 'every image eventually loads');
  assert.ok(peak <= limit);
  const busiest = Math.max(...starts.map(from => starts.filter(at => at >= from && at < from + 1000).length));
  assert.ok(busiest <= 13, `busiest second started ${busiest}`);
});
