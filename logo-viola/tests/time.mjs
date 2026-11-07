import assert from 'node:assert/strict';
import { baghdadDateTime, baghdadDeadline, baghdadInput, baghdadYear } from '../src/time.ts';

const utc = '2026-09-26T09:45:00.000Z';
assert.equal(baghdadInput(utc), '2026-09-26T12:45');
assert.equal(baghdadDeadline('2026-09-26T12:45'), utc);
assert.match(baghdadDateTime(utc), /12:45/);
assert.equal(baghdadDeadline(''), null);
assert.equal(baghdadYear(), new Intl.DateTimeFormat('en', { timeZone: 'Asia/Baghdad', year: 'numeric' }).format(new Date()));
console.log('Baghdad time conversion passed');
