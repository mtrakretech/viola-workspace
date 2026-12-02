import assert from 'node:assert/strict';
import { monthlyTaskDates } from '../clients__calendar/cc_mtr_1/resources/js/Pages/Calendar/monthlyTaskDates';
assert.deepEqual(monthlyTaskDates('2026-12-02', [1]), ['2026-12-07','2026-12-14','2026-12-21','2026-12-28']);
assert.equal(monthlyTaskDates('2028-02-01', [2]).length, 5);
assert.equal(monthlyTaskDates('2026-12-02', []).length, 0);
assert.equal(monthlyTaskDates('2026-12-02', [1,1]).length, 4);
assert.equal(monthlyTaskDates('2026-12-02', [0,6]).length, 8);
console.log('Monthly task date checks passed.');
