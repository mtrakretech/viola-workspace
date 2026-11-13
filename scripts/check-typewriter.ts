import assert from 'node:assert/strict';
import { nextTypewriterFrame } from '../src/components/ai/TypewriterText';
const texts = ['Hi', 'A'];
let frame = { index: 0, length: 0, deleting: false };
const expected = [
  [0,1,false], [0,2,false], [0,2,true], [0,1,true], [0,0,true],
  [1,0,false], [1,1,false], [1,1,true], [1,0,true], [0,0,false],
];
for (const state of expected) {
  frame = nextTypewriterFrame(frame, texts);
  assert.deepEqual([frame.index, frame.length, frame.deleting], state);
}
assert.deepEqual(nextTypewriterFrame({ index:0, length:0, deleting:false }, ['']), { index:0, length:0, deleting:true });
console.log('Typewriter typing, hold, deletion, phrase rotation and looping verified.');
