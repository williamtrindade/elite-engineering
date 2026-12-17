// Long lists are built a batch at a time: hundreds of cards at once froze phones for seconds on
// every load, filter and search. The next batch is appended when an invisible sentinel after
// the last card comes within `margin` of the viewport, so scrolling never reaches the end first.

/**
 * @param {Element} container        where the items go (appended after what's already there)
 * @param {Array} items
 * @param {(item: any) => Node} renderItem
 * @returns {{ stop(): void }}       call before the container is rebuilt, so stale batches don't land
 */
export function renderInBatches(container, items, renderItem, {
    batchSize = 24,
    margin = '1500px',
    Observer = globalThis.IntersectionObserver
} = {}) {
    let next = 0;
    let observer = null;
    const sentinel = container.ownerDocument.createElement('div');
    sentinel.dataset.batchSentinel = '';
    sentinel.setAttribute('aria-hidden', 'true');

    const stop = () => {
        observer?.disconnect();
        sentinel.remove();
    };

    const appendBatch = () => {
        // Build off-DOM and insert once: one layout (and one Tailwind CDN scan) per batch
        const fragment = container.ownerDocument.createDocumentFragment();
        for (const item of items.slice(next, next + batchSize)) fragment.appendChild(renderItem(item));
        next += batchSize;
        container.insertBefore(fragment, sentinel.parentNode === container ? sentinel : null);
        if (next >= items.length) stop();
    };

    appendBatch();
    if (next < items.length) {
        container.appendChild(sentinel);
        observer = new Observer(entries => {
            if (entries.some(entry => entry.isIntersecting)) appendBatch();
        }, { rootMargin: `0px 0px ${margin} 0px` });
        observer.observe(sentinel);
    }

    return { stop };
}
