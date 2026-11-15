import assert from 'node:assert/strict';
import { chartArrival } from '../clients__calendar/cc_mtr_1/resources/js/Pages/Reports/chartArrival';

let intersect!: (entries: { isIntersecting: boolean }[]) => void;
let reduce!: () => void;
let reduced = false;
let disconnected = false;
Object.assign(globalThis, {
    window: { IntersectionObserver: true },
    matchMedia: () => ({ matches: reduced, addEventListener(_: string, callback: () => void) { reduce = callback; }, removeEventListener() {} }),
    IntersectionObserver: class {
        constructor(callback: typeof intersect) { intersect = callback; }
        observe() {}
        disconnect() { disconnected = true; }
    },
});
for (const type of ['bar', 'line', 'doughnut', 'polarArea', 'pie', 'radar']) {
    const updates: unknown[] = [];
    const chart = { config: { type }, canvas: {}, options: { animation: false as any }, stop() {}, update(mode?: string) { updates.push(mode); } };
    chartArrival.afterInit!.call(chartArrival, chart as any, {} as any, {});
    assert.deepEqual(updates, [], 'No offscreen animation');
    intersect([{ isIntersecting: true }]);
    assert.deepEqual(updates, ['reset', undefined], 'Resolve animation options and reset before building');
    assert.equal(chart.options.animation.duration, 2200);
    intersect([{ isIntersecting: true }]);
    assert.equal(updates.length, 2, 'No idle replay');
    intersect([{ isIntersecting: false }]);
    intersect([{ isIntersecting: true }]);
    assert.equal(updates.length, 4, 'Scroll re-entry rebuilds geometry');
    if (['doughnut', 'polarArea', 'pie'].includes(type)) {
        assert.equal(chart.options.animation.animateRotate, true);
        assert.equal(chart.options.animation.animateScale, true);
    }
    reduce();
    assert.equal(chart.options.animation, false);
    assert.equal(updates.at(-1), 'none');
    chartArrival.afterDestroy!.call(chartArrival, chart as any, {} as any, {});
    assert(disconnected);
}
reduced = true;
chartArrival.afterInit!.call(chartArrival, {} as any, {} as any, {});
console.log('Report chart checks passed.');
