import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initFilterScroll, scrollEdges, wheelToSideways } from '../../web/src/ui/filterScroll.js';

// A strip 1000px wide showing 400px of it
const strip = (scrollLeft) => ({ scrollLeft, scrollWidth: 1000, clientWidth: 400 });

test('scrollEdges says which sides still have logos to scroll to', () => {
    assert.deepEqual(scrollEdges(strip(0)), { start: false, end: true });
    assert.deepEqual(scrollEdges(strip(300)), { start: true, end: true });
    assert.deepEqual(scrollEdges(strip(600)), { start: true, end: false });
    // Subpixel widths can leave the end a fraction short
    assert.deepEqual(scrollEdges(strip(599.5)), { start: true, end: false });
    assert.deepEqual(scrollEdges({ scrollLeft: 0, scrollWidth: 400, clientWidth: 400 }), { start: false, end: false });
});

test('wheelToSideways turns a vertical wheel into sideways scroll while the strip can move', () => {
    assert.equal(wheelToSideways({ deltaX: 0, deltaY: 100 }, strip(0)), 100);
    assert.equal(wheelToSideways({ deltaX: 0, deltaY: -100 }, strip(300)), -100);
});

test('wheelToSideways leaves the wheel to the page at the ends and for sideways gestures', () => {
    // At an end the page scrolls as usual instead of the strip swallowing the wheel
    assert.equal(wheelToSideways({ deltaX: 0, deltaY: 100 }, strip(600)), null);
    assert.equal(wheelToSideways({ deltaX: 0, deltaY: -100 }, strip(0)), null);
    // Trackpads already scroll sideways on their own
    assert.equal(wheelToSideways({ deltaX: 80, deltaY: 10 }, strip(300)), null);
    // Nothing to scroll
    assert.equal(wheelToSideways({ deltaX: 0, deltaY: 100 }, { scrollLeft: 0, scrollWidth: 400, clientWidth: 400 }), null);
});

// A real row in a linkedom document, with pointer events the test sends by hand
const dragSetup = async () => {
    const { parseHTML } = await import('linkedom');
    const { document, window } = parseHTML(`<!doctype html><html><body>
        <div id="strip"><div id="row"><button id="logo"></button></div>
        <button id="prev"></button><button id="next"></button></div></body></html>`);
    globalThis.window = window;
    globalThis.document = document;
    globalThis.MutationObserver = window.MutationObserver;
    const row = document.getElementById('row');
    Object.assign(row, { scrollLeft: 200, scrollWidth: 1000, clientWidth: 400 });
    initFilterScroll(row, {
        strip: document.getElementById('strip'),
        prevBtn: document.getElementById('prev'),
        nextBtn: document.getElementById('next')
    });
    const pointer = (target, type, clientX, extra = {}) => {
        const event = new window.Event(type, { bubbles: true, cancelable: true });
        Object.assign(event, { clientX, pointerType: 'mouse', button: 0, ...extra });
        target.dispatchEvent(event);
        return event;
    };
    return { document, window, row, logo: document.getElementById('logo'), pointer };
};

test('dragging the row with the mouse scrolls it, and the release is not a click on a logo', async () => {
    const { window, row, logo, pointer } = await dragSetup();
    const click = () => pointer(logo, 'click', 240);

    pointer(logo, 'pointerdown', 300);
    pointer(window, 'pointermove', 240);
    assert.equal(row.scrollLeft, 260);
    assert.ok(row.classList.contains('is-dragging'));
    pointer(window, 'pointerup', 240);
    assert.ok(!row.classList.contains('is-dragging'));

    // linkedom has no capture phase, so the logo's own listener can't be shown blocked here
    // (checked in a real browser); the release's click is cancelled, the next one isn't
    assert.ok(click().defaultPrevented);
    assert.ok(!click().defaultPrevented);
});

test('a press that barely moves is still a click, and touch is left alone', async () => {
    const { window, row, logo, pointer } = await dragSetup();

    pointer(logo, 'pointerdown', 300);
    pointer(window, 'pointermove', 298);
    pointer(window, 'pointerup', 298);
    assert.ok(!pointer(logo, 'click', 298).defaultPrevented);
    assert.equal(row.scrollLeft, 200);

    pointer(logo, 'pointerdown', 300, { pointerType: 'touch' });
    pointer(window, 'pointermove', 200, { pointerType: 'touch' });
    assert.equal(row.scrollLeft, 200);
});
