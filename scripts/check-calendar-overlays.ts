import assert from 'node:assert/strict';
import { closeOverlay } from '../clients__calendar/cc_mtr_1/resources/js/Pages/Calendar/closeOverlay';

let reduced = false;
let closed = 0;
const animations: Array<{ finish: () => void }> = [];
const animate = () => {
    let finish!: () => void;
    const finished = new Promise<void>(resolve => { finish = resolve; });
    animations.push({ finish });
    return { finished };
};
const overlay = { dataset: {} as Record<string, string>, animate, querySelector: () => ({ animate, matches: () => false }) };
Object.assign(globalThis, { document: { querySelector: () => overlay }, matchMedia: () => ({ matches: reduced }) });
closeOverlay('.test', () => closed++);
assert.equal(closed, 0);
closeOverlay('.test', () => closed++);
assert.equal(animations.length, 2, 'Repeated close must not schedule twice');
animations.forEach(animation => animation.finish());
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(closed, 1);
reduced = true;
closeOverlay('.test', () => closed++);
assert.equal(closed, 2, 'Reduced motion closes immediately');
console.log('Calendar overlay checks passed.');
