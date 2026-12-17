import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { renderInBatches } from '../../web/src/ui/renderInBatches.js';

// A container plus a fake IntersectionObserver the test can trigger by hand
const setup = () => {
    const { document } = parseHTML('<!doctype html><html><body><div id="grid"></div></body></html>');
    const observers = [];
    class FakeObserver {
        constructor(callback) { this.callback = callback; this.targets = new Set(); observers.push(this); }
        observe(el) { this.targets.add(el); }
        disconnect() { this.targets.clear(); this.disconnected = true; }
        // Pretends the sentinel scrolled near the viewport
        fire() { this.callback([...this.targets].map(target => ({ target, isIntersecting: true }))); }
    }
    const container = document.getElementById('grid');
    const render = n => Object.assign(document.createElement('article'), { textContent: String(n) });
    const items = Array.from({ length: 25 }, (_, i) => i);
    return { document, container, render, items, observers, Observer: FakeObserver };
};

test('renderInBatches shows only the first batch, then the next one as the end nears', () => {
    const { container, render, items, observers, Observer } = setup();

    renderInBatches(container, items, render, { batchSize: 10, Observer });
    assert.equal(container.querySelectorAll('article').length, 10);

    observers[0].fire();
    assert.equal(container.querySelectorAll('article').length, 20);

    observers[0].fire();
    const cards = [...container.querySelectorAll('article')];
    assert.equal(cards.length, 25);
    assert.equal(cards.at(-1).textContent, '24');
    // Everything is in: the observer stops and the sentinel is gone
    assert.ok(observers[0].disconnected);
    assert.equal(container.querySelector('[data-batch-sentinel]'), null);
});

test('renderInBatches with fewer items than a batch needs no observer', () => {
    const { container, render, observers, Observer } = setup();

    renderInBatches(container, [1, 2, 3], render, { batchSize: 10, Observer });
    assert.equal(container.querySelectorAll('article').length, 3);
    assert.equal(observers.length, 0);
});

test('a new render stops the previous one from adding stale cards', () => {
    const { container, render, items, observers, Observer } = setup();

    const first = renderInBatches(container, items, render, { batchSize: 10, Observer });
    container.innerHTML = '';
    first.stop();
    renderInBatches(container, [100, 101], render, { batchSize: 10, Observer });

    observers[0].fire();
    assert.deepEqual([...container.querySelectorAll('article')].map(a => a.textContent), ['100', '101']);
});
