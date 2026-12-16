// Motion that shows where a post opens: inside the site it grows out of its card
// (ArticleViewer), outside it flies an arrow off the card to the new tab.

export const FULL_CLIP = 'inset(0px 0px 0px 0px round 0px)';

/**
 * A clip-path that cuts the full-screen viewer down to a card's rect. Clamped to the
 * viewport, so a card scrolled partly off screen grows from the part that shows.
 */
export function clipFromRect(rect, viewport, radius = 16) {
    const clamp = (value, max) => Math.round(Math.min(Math.max(value, 0), max));
    const top = clamp(rect.top, viewport.height);
    const left = clamp(rect.left, viewport.width);
    const bottom = clamp(viewport.height - rect.top - rect.height, viewport.height);
    const right = clamp(viewport.width - rect.left - rect.width, viewport.width);
    return `inset(${top}px ${right}px ${bottom}px ${left}px round ${radius}px)`;
}

/** Whether a click opens the post in ArticleViewer: embeddable, and no Ctrl/Cmd/Shift asking for a tab. */
export function opensInside(article, event) {
    return article.embeddable && !event?.metaKey && !event?.ctrlKey && !event?.shiftKey;
}

export function prefersReducedMotion() {
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * An arrow that leaves the card's corner, as the post opens in a new tab. Start it on
 * pointerdown: the tab takes focus on click, so an arrow started then plays unseen.
 */
export function flyOut(card) {
    if (prefersReducedMotion()) return;
    const arrow = Object.assign(document.createElement('span'), {
        className: 'card-fly',
        ariaHidden: 'true',
        innerHTML: '<i class="fas fa-arrow-up-right-from-square"></i>'
    });
    card.append(arrow);
    arrow.animate(
        [{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { transform: 'translate(24px, -24px) scale(1.3)', opacity: 0 }],
        { duration: 450, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
    ).finished.then(() => arrow.remove(), () => arrow.remove());
}

/** Resolves on the target's first load, or after timeoutMs so a slow post still shows. */
export function whenLoaded(target, timeoutMs) {
    return new Promise(resolve => {
        const done = (result) => {
            clearTimeout(timer);
            target.removeEventListener('load', onLoad);
            resolve(result);
        };
        const onLoad = () => done('load');
        const timer = setTimeout(() => done('timeout'), timeoutMs);
        target.addEventListener('load', onLoad);
    });
}
