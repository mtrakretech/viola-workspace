// Run: node --experimental-strip-types resources/js/Pages/Spaces/borderPaths.test.mjs
import assert from 'node:assert/strict';
import { borderPaths } from './borderPaths.ts';
for (const [w,h] of [[260,200],[320,500],[10,10]]) {
 const paths = borderPaths(w,h);
 assert.equal(paths.length,2);
 for (const path of paths) { assert.ok(path.startsWith(`M 1 ${h/2}`)); assert.ok(path.endsWith(`V ${h/2}`)); assert.ok(!path.includes('NaN')); }
 assert.notEqual(paths[0],paths[1]);
}
