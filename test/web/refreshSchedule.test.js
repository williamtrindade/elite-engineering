import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextRefreshAt, minutesUntilNextRefresh } from '../../web/src/core/refreshSchedule.js';

// Local times: the schedule follows the reader's clock
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute);

test('the next refresh is the next noon or midnight', () => {
    assert.deepEqual(nextRefreshAt(at(16, 11, 0)), at(16, 12));
    assert.deepEqual(nextRefreshAt(at(16, 12, 0)), at(17, 0));
    assert.deepEqual(nextRefreshAt(at(16, 23, 59)), at(17, 0));
    assert.deepEqual(nextRefreshAt(at(16, 0, 0)), at(16, 12));
});

test('the cache lasts until then', () => {
    assert.equal(minutesUntilNextRefresh(at(16, 11, 0)), 60);
    assert.equal(minutesUntilNextRefresh(at(16, 23, 30)), 30);
    assert.equal(minutesUntilNextRefresh(at(16, 0, 0)), 12 * 60);
});

test('works across the end of a month', () => {
    assert.deepEqual(nextRefreshAt(new Date(2026, 11, 31, 18)), new Date(2027, 0, 1, 0));
});
