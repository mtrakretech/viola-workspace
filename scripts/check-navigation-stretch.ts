import assert from 'node:assert/strict';
import { navigationStretch } from '../src/lib/navigationStretch';
for (const [from, to] of [[{left:8,width:44},{left:200,width:44}],[{left:200,width:44},{left:8,width:44}],[{left:8,width:36},{left:48,width:44}]]) {
 const frames=navigationStretch(from,to);
 assert.equal(frames[0].left,from.left+'px');
 assert.equal(frames[2].left,to.left+'px');
 assert.equal(frames[2].width,to.width+'px');
 assert.equal(parseFloat(frames[1].left),Math.min(from.left,to.left));
 assert.equal(parseFloat(frames[1].width),Math.max(from.left+from.width,to.left+to.width)-Math.min(from.left,to.left));
}
console.log('Navigation stretch checks passed.');
