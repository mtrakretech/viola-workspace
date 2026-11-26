import { transformSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const styles = new Map();
const root = { dataset: {}, clientHeight: 800, style: { setProperty: (key, value) => styles.set(key, value), removeProperty: key => styles.delete(key) } };
class Field { closest() { return true; } matches() { return true; } }
const viewport = Object.assign(new EventTarget(), { height: 800, width: 390, scale: 1, offsetTop: 0 });
const document = Object.assign(new EventTarget(), { documentElement: root, activeElement: null });
const source = readFileSync(new URL('../src/hooks/useKeyboardViewport.ts', import.meta.url), 'utf8');
const { code } = transformSync(source, { loader: 'ts', format: 'cjs' });
const module = { exports: {} };
let cleanup, pending;
new Function('module', 'require', 'window', 'document', 'HTMLElement', 'requestAnimationFrame', 'cancelAnimationFrame', code)(
  module, () => ({ useEffect: effect => { cleanup = effect(); } }), { visualViewport: viewport }, document, Field,
  callback => { pending = callback; return 1; }, () => {},
);
module.exports.useKeyboardViewport(true);
const fire = (target, event) => { target.dispatchEvent(new Event(event)); pending?.(); pending = null; };
document.activeElement = new Field();
fire(document, 'focusin');
assert.equal(root.dataset.aiKeyboard, undefined);
viewport.height = 460;
fire(viewport, 'resize');
assert.equal(styles.get('--ai-visible-height'), '460px');
viewport.offsetTop = 42;
fire(viewport, 'scroll');
assert.equal(styles.get('--ai-visible-top'), '42px');
document.activeElement = null;
fire(document, 'focusout');
assert.equal(root.dataset.aiKeyboard, 'open');
viewport.height = 800;
fire(viewport, 'resize');
assert.equal(styles.size, 0);
document.activeElement = new Field();
viewport.scale = 1.2;
viewport.height = 470;
fire(viewport, 'resize');
assert.equal(styles.size, 0);
viewport.scale = 1;
fire(viewport, 'resize');
assert.equal(root.dataset.aiKeyboard, 'open');
cleanup();
assert.equal(styles.size, 0);
assert.equal(root.dataset.aiKeyboard, undefined);
console.log('Keyboard focus, resize, pan, dismissal, zoom and cleanup checks passed.');
