import assert from 'node:assert/strict';
import { observeArrival } from '../src/lib/observeArrival';

let intersect!: (entries: any[]) => void;
let reduced = false;
let viewport: unknown;
const calls: any[] = [];
const elements = Array.from({ length: 3 }, () => ({
    matches: () => true,
    style: { opacity: '', removeProperty() { this.opacity = ''; } },
    querySelectorAll: () => [{ decode: () => Promise.reject(new Error('Broken image')) }],
    animate: (_frames: any, options: any) => { assert.equal(_frames[0].translate, '-12px 0'); calls.push(options); return { finished: Promise.resolve(), cancel() {} }; },
}));
Object.assign(globalThis, {
    HTMLElement: class { animate() {} },
    matchMedia: () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }),
    window: { IntersectionObserver: true },
    IntersectionObserver: class { constructor(callback: any, options: any) { intersect = callback; viewport = options.root; } observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
});
const root = { querySelectorAll: () => elements } as unknown as HTMLElement;
const stop = observeArrival(root, '.record');
assert(elements.every(element => element.style.opacity === ''), 'Content stays visible while observation is pending');
intersect(elements.slice(0, 2).map(target => ({ target, isIntersecting: true })));
await new Promise(resolve => setTimeout(resolve, 0));
assert.deepEqual(calls.map(call => call.delay), [0, 65]);
assert.equal(calls.length, 2, 'Offscreen record does not animate');
intersect([{ target: elements[2], isIntersecting: true }]);
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(calls[2].delay, 0, 'New scroll batch starts immediately');
assert(calls.every(call => call.duration === 320));
intersect([{ target: elements[0], isIntersecting: false }]);
assert.equal(elements[0].style.opacity, '', 'Offscreen content remains readable');
intersect([{ target: elements[0], isIntersecting: true }]);
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(calls.length, 4, 'Scroll re-entry replays arrival');
stop();
assert(elements.every(element => element.style.opacity === ''));
const stopProfile = observeArrival(root, '.record', root);
assert.equal(viewport, root, 'Profile uses its actual scroll viewport');
stopProfile();
reduced = true;
observeArrival(root, '.record')();
assert.equal(calls.length, 4);
console.log('Annotated motion checks passed.');
