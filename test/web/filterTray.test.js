import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { initFilterTray } from '../../web/src/ui/FilterTray.js';

const setup = ({ onOpen } = {}) => {
    const { document, window } = parseHTML(`<!doctype html><html><body>
        <main id="outside"></main>
        <div id="tray"><button id="done"></button><button id="logo"></button></div>
        <button id="filterBtn" aria-controls="tray"></button>
        </body></html>`);
    globalThis.document = document;
    const button = document.getElementById('filterBtn');
    const tray = document.getElementById('tray');
    let focusedLogo = 0;
    document.getElementById('logo').focus = () => { focusedLogo += 1; };
    const controls = initFilterTray(button, tray, { doneBtn: document.getElementById('done'), onOpen });
    const key = name => Object.assign(new window.Event('keydown'), { key: name });
    const pointer = target => target.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
    return { document, window, button, tray, controls, key, pointer, focusedLogo: () => focusedLogo };
};

const isOpen = ({ document, button }) =>
    document.body.classList.contains('filter-open') && button.getAttribute('aria-expanded') === 'true';

test('starts closed, and the filter button toggles it', () => {
    const page = setup();
    assert.equal(page.button.getAttribute('aria-expanded'), 'false');
    page.button.click();
    assert.ok(isOpen(page));
    page.button.click();
    assert.ok(!isOpen(page));
});

test('opening calls onOpen first (it closes Reels, the viewer and search)', () => {
    let calls = 0;
    const page = setup({ onOpen: () => { calls += 1; } });
    page.button.click();
    assert.equal(calls, 1);
});

test('Done, Escape and a tap outside close it; a tap inside keeps it', () => {
    const page = setup();
    page.button.click();
    page.document.getElementById('done').click();
    assert.ok(!isOpen(page));

    page.controls.open();
    page.document.dispatchEvent(page.key('Escape'));
    assert.ok(!isOpen(page));

    page.controls.open();
    page.pointer(page.document.getElementById('logo'));
    assert.ok(isOpen(page));
    page.pointer(page.document.getElementById('outside'));
    assert.ok(!isOpen(page));
});

test('the tap on the filter button itself is not "outside" (no close-then-reopen)', () => {
    const page = setup();
    page.button.click();
    page.pointer(page.button);
    page.button.click();
    assert.ok(!isOpen(page));
});

test('Escape that closes the tray stops there: Reels behind it stays open', () => {
    const page = setup();
    let reached = 0;
    // Registered after the tray, like Reels' own Esc handler
    page.document.addEventListener('keydown', () => { reached += 1; });
    page.controls.open();
    page.document.dispatchEvent(page.key('Escape'));
    assert.ok(!isOpen(page));
    assert.equal(reached, 0);

    // Closed, the tray lets Escape through
    page.document.dispatchEvent(page.key('Escape'));
    assert.equal(reached, 1);
});
