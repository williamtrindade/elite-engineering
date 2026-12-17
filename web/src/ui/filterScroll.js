// The company logos are one row that scrolls sideways. Touch and trackpads do that on their own;
// a mouse wheel only scrolls up and down (sideways needs Shift), so on desktop the wheel is
// turned sideways over the row, the row can be dragged with the mouse, and round arrows at its
// edges show there's more and scroll it.

// Below this the row counts as at its end (subpixel widths leave a fraction over)
const EDGE_SLACK = 1;
// A mouse press that moves less than this is a click on a logo, not a drag
const DRAG_THRESHOLD = 5;

/** Which sides still have logos past the visible part */
export function scrollEdges({ scrollLeft, scrollWidth, clientWidth }) {
    return {
        start: scrollLeft > EDGE_SLACK,
        end: scrollLeft + clientWidth < scrollWidth - EDGE_SLACK
    };
}

/**
 * How far a wheel event should move the row sideways, or null to leave it to the page:
 * sideways gestures (trackpads) already work, and at an end the page keeps scrolling.
 */
export function wheelToSideways({ deltaX, deltaY }, row) {
    if (Math.abs(deltaX) >= Math.abs(deltaY)) return null;
    const edges = scrollEdges(row);
    if (deltaY > 0 ? !edges.end : !edges.start) return null;
    return deltaY;
}

export function initFilterScroll(row, { strip, prevBtn, nextBtn }) {
    const update = () => {
        const { start, end } = scrollEdges(row);
        strip.classList.toggle('can-scroll-start', start);
        strip.classList.toggle('can-scroll-end', end);
    };

    row.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    // The logos are re-rendered on every filter click (UI.renderFilters)
    new MutationObserver(update).observe(row, { childList: true });
    update();

    row.addEventListener('wheel', event => {
        const delta = wheelToSideways(event, row);
        if (delta === null) return;
        event.preventDefault();
        row.scrollLeft += delta;
    }, { passive: false });

    // Mouse drag (touch already swipes the row natively)
    let drag = null;
    let swallowClick = false;
    row.addEventListener('pointerdown', event => {
        swallowClick = false;
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        drag = { x: event.clientX, scrollLeft: row.scrollLeft, moved: false };
    });
    window.addEventListener('pointermove', event => {
        if (!drag) return;
        const dx = event.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
        drag.moved = true;
        row.classList.add('is-dragging');
        row.scrollLeft = drag.scrollLeft - dx;
    });
    window.addEventListener('pointerup', () => {
        if (drag?.moved) swallowClick = true;
        drag = null;
        row.classList.remove('is-dragging');
    });
    // The release after a drag would land as a click on whatever logo is under the mouse
    row.addEventListener('click', event => {
        if (!swallowClick) return;
        swallowClick = false;
        event.stopPropagation();
        event.preventDefault();
    }, true);
    // Without this the browser drags the logo image instead of scrolling
    row.addEventListener('dragstart', event => event.preventDefault());

    const page = direction => {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    prevBtn.addEventListener('click', () => page(-1));
    nextBtn.addEventListener('click', () => page(1));
}
