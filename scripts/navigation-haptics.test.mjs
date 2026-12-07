import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { transformSync } from 'esbuild';

const code = transformSync(readFileSync(new URL('../src/lib/navigationHaptics.ts', import.meta.url), 'utf8'), { loader: 'ts', format: 'cjs' }).code;
function load(window = {}, coarse = false) {
  let time = 0;
  const vibrations = [];
  const context = { module: { exports: {} }, window: { matchMedia: () => ({ matches: coarse }), ...window }, navigator: { vibrate: ms => vibrations.push(ms) }, performance: { now: () => time } };
  vm.runInNewContext(code, context);
  return { tap: context.module.exports.navigationHaptic, advance: () => { time += 100; }, vibrations };
}

test('native bridge takes priority and duplicate events are throttled', () => {
  let calls = 0;
  const h = load({ violaTabHaptic: () => { calls++; } }, true);
  h.tap(); h.tap();
  assert.equal(calls, 1);
  h.advance(); h.tap();
  assert.equal(calls, 2);
  assert.deepEqual(h.vibrations, []);
});

test('older native builds use their existing Capacitor plugin', () => {
  const calls = [];
  const h = load({ Capacitor: { isNativePlatform: () => true, Plugins: { Haptics: { impact: async options => { calls.push(options.style); } } } } }, true);
  h.tap();
  assert.deepEqual(calls, ['LIGHT']);
  assert.deepEqual(h.vibrations, []);
});

test('mobile browser fallback is short and desktop is silent', () => {
  const mobile = load({}, true); mobile.tap();
  assert.deepEqual(mobile.vibrations, [10]);
  const desktop = load(); desktop.tap();
  assert.deepEqual(desktop.vibrations, []);
});

test('bridge exceptions and rejected promises cannot interrupt navigation', async () => {
  assert.doesNotThrow(() => load({ violaTabHaptic: () => { throw new Error('Unavailable'); } }).tap());
  load({ violaTabHaptic: () => Promise.reject(new Error('Unavailable')) }).tap();
  await new Promise(resolve => setTimeout(resolve, 0));
});
