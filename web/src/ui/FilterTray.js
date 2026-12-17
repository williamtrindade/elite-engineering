// Filter tray: the bottom nav's last button opens a row of company logos above the nav. The reader
// picks blogs there (UI.renderFilters) and closes it with Done, the button again, Esc or a tap outside.

/**
 * @param {HTMLElement} button  the nav's filter button (aria-controls the tray)
 * @param {HTMLElement} tray
 * @param {{ doneBtn?: HTMLElement, onOpen?: () => void }} options  onOpen runs first, to close
 *        whatever covers the feed (Reels, the viewer, search)
 */
export function initFilterTray(button, tray, { doneBtn, onOpen = () => {} } = {}) {
    const isOpen = () => document.body.classList.contains('filter-open');

    const set = (open) => {
        document.body.classList.toggle('filter-open', open);
        button.setAttribute('aria-expanded', String(open));
        button.classList.toggle('is-open', open);
    };

    const open = () => {
        if (isOpen()) return;
        onOpen();
        set(true);
    };

    const close = () => {
        if (!isOpen()) return;
        // The tray hides with focus inside it, so hand focus back to its button (not to <body>)
        const hadFocus = tray.contains(document.activeElement);
        set(false);
        if (hadFocus) button.focus?.();
    };

    set(false);
    button.addEventListener('click', () => (isOpen() ? close() : open()));
    doneBtn?.addEventListener('click', close);
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !isOpen()) return;
        close();
        // Registered before Reels' handler: this Esc is the tray's, so Reels stays open
        event.stopImmediatePropagation();
    });
    // A tap anywhere else closes it, like a menu; the button handles its own clicks
    document.addEventListener('pointerdown', (event) => {
        if (isOpen() && !tray.contains(event.target) && !button.contains(event.target)) close();
    });

    return { open, close, isOpen };
}
