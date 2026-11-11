// Run: node --experimental-strip-types resources/js/Pages/Spaces/touchView.test.mjs
import assert from 'node:assert/strict';
import { pinchView } from './touchView.ts';
assert.deepEqual(pinchView({ x: 0, y: 0, zoom: 1 }, { x: 100, y: 100, distance: 100 }, { x: 120, y: 130, distance: 200 }), { zoom: 2, x: -80, y: -70 });
assert.equal(pinchView({ x: 0, y: 0, zoom: 1 }, { x: 0, y: 0, distance: 0 }, { x: 0, y: 0, distance: 0 }).zoom, .01);
