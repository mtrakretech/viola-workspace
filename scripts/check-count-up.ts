import assert from 'node:assert/strict';
import { countAt } from '../clients__calendar/cc_mtr_1/resources/js/Components/CountUp';

for (const value of [0, 1, 5, 26, 212, 10000]) {
    assert.equal(countAt(value, -1), 0);
    assert.equal(countAt(value, 0), 0);
    assert.equal(countAt(value, 1), value);
    assert.equal(countAt(value, 2), value);
    let previous = 0;
    for (let step = 0; step <= 100; step++) {
        const current = countAt(value, step / 100);
        assert(current >= previous && current <= value);
        previous = current;
    }
}
console.log('Count-up checks passed.');
