import assert from 'node:assert/strict';
type Entry = { type: 'text' | 'title' | 'attachments'; value: string };
let textBurstOpen = false;
let timer = 0;
function push(history: Entry[], entry: Entry, now: number) {
  if (history.at(-1)?.type === entry.type && history.at(-1)?.value === entry.value) return now;
  if (entry.type === 'text' && textBurstOpen) { timer = now + 450; return now; }
  if (entry.type === 'text') { textBurstOpen = true; timer = now + 450; }
  history.push(entry);
  if (history.length > 50) history.shift();
  return now;
}
const history: Entry[] = [];
push(history, { type: 'text', value: '<p></p>' }, 1000);
push(history, { type: 'text', value: '<p>h</p>' }, 1100);
push(history, { type: 'text', value: '<p>he</p>' }, 1200);
if (timer <= 1800) textBurstOpen = false;
push(history, { type: 'text', value: '<p>hello</p>' }, 1800);
assert.deepEqual(history.map(item => item.value), ['<p></p>', '<p>hello</p>']);
push(history, { type: 'title', value: 'before' }, 2000);
push(history, { type: 'attachments', value: '[]' }, 2100);
assert.deepEqual(history.slice(-2).map(item => item.type), ['title', 'attachments']);
console.log('Notes history checks passed');
