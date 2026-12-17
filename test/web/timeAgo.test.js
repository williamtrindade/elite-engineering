import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeAgo } from '../../web/src/ui/format.js';

const now = Date.UTC(2026, 11, 16, 12);
const ago = ms => timeAgo(now - ms, now);

test('reads like a social feed: minutes, hours, days, then the date', () => {
    assert.equal(ago(10_000), 'now');
    assert.equal(ago(45 * 60_000), '45m');
    assert.equal(ago(3 * 3600_000), '3h');
    assert.equal(ago(2 * 86400_000), '2d');
    assert.equal(ago(10 * 86400_000), 'Dec 6');
});

test('no timestamp, no age', () => {
    assert.equal(timeAgo(0, now), '');
});
