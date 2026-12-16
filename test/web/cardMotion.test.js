import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipFromRect, FULL_CLIP, opensInside, whenLoaded } from '../../web/src/ui/cardMotion.js';

test('clipFromRect turns a card rect into insets from each viewport edge', () => {
    assert.equal(
        clipFromRect({ top: 100, left: 20, width: 300, height: 200 }, { width: 1000, height: 800 }),
        'inset(100px 680px 500px 20px round 16px)'
    );
});

test('clipFromRect clamps a card scrolled partly off screen to the viewport', () => {
    assert.equal(
        clipFromRect({ top: -50, left: 0, width: 400, height: 300 }, { width: 400, height: 800 }),
        'inset(0px 0px 550px 0px round 16px)'
    );
});

test('FULL_CLIP covers the whole viewport', () => {
    assert.equal(FULL_CLIP, 'inset(0px 0px 0px 0px round 0px)');
});

test('opensInside: a plain click on an embeddable post stays on the site, anything else leaves', () => {
    const here = { embeddable: true };
    const blog = { embeddable: false };

    assert.equal(opensInside(here, {}), true);
    assert.equal(opensInside(here, null), true);
    assert.equal(opensInside(blog, {}), false);
    assert.equal(opensInside(here, { ctrlKey: true }), false);
    assert.equal(opensInside(here, { metaKey: true }), false);
    assert.equal(opensInside(here, { shiftKey: true }), false);
});

test('whenLoaded resolves on load, before the timeout', async () => {
    const target = new EventTarget();
    const result = whenLoaded(target, 1000);
    target.dispatchEvent(new Event('load'));
    assert.equal(await result, 'load');
});

test('whenLoaded gives up after the timeout, so a slow post still shows', async () => {
    assert.equal(await whenLoaded(new EventTarget(), 10), 'timeout');
});
