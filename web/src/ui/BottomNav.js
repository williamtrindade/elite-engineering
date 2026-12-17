// Floating bottom navigation bar: marks the active item and opens the search page (SearchPage.js).
// Its last item, the filter, is a toggle with its own module (FilterTray.js).
const HASHES = { '#reels': 'reels', '#search': 'search' };

export function parseNavHash(hash) {
    return HASHES[hash] ?? null;
}

/**
 * Links from the advertise page's nav (./#reels, ./#search) do what that item does on arrival.
 * Reels needs articles, so with none (failed or empty load) the page just stays home.
 * @returns {boolean} whether the hash was one of ours (the caller then drops it from the URL)
 */
export function followNavHash(hash, { canOpenReels, openReels, openSearch }) {
    const target = parseNavHash(hash);
    if (target === 'reels' && canOpenReels) openReels();
    if (target === 'search') openSearch();
    return target !== null;
}

export function setActiveItem(nav, item) {
    for (const el of nav.querySelectorAll('[data-nav-item]')) {
        const active = el.dataset.navItem === item;
        el.classList.toggle('is-active', active);
        if (active) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
    }
}

export function initBottomNav(nav, { searchBar, searchInput, closeSearchBtn, onHome, onSearch = () => {}, onClose = () => {}, page }) {
    const scrollToTop = () => {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    };

    const closeSearch = () => {
        if (!document.body.classList.contains('nav-searching')) return;
        // The bar hides with focus inside it, so hand focus back to the nav (not to <body>)
        const hadFocus = searchBar.contains(document.activeElement);
        document.body.classList.remove('nav-searching');
        setActiveItem(nav, currentItem());
        if (hadFocus) nav.querySelector('[data-nav-item="search"]')?.focus();
        onClose();
    };

    // The nav stays up over Reels, like Instagram's, so it shows Reels as the current place
    const currentItem = () => document.body.classList.contains('reels-open') ? 'reels' : page;
    setActiveItem(nav, currentItem());
    new MutationObserver(() => {
        if (!document.body.classList.contains('nav-searching')) setActiveItem(nav, currentItem());
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    // On the advertise page these two are plain links, so only buttons get handlers
    const home = nav.querySelector('[data-nav-item="home"]');
    if (home?.tagName === 'BUTTON') {
        home.addEventListener('click', () => {
            onHome();
            scrollToTop();
        });
    }

    const search = nav.querySelector('[data-nav-item="search"]');
    if (search?.tagName === 'BUTTON') {
        // The search page covers the feed (body.nav-searching) with the field focused
        search.addEventListener('click', () => {
            // First: closing Reels or the viewer hands focus back to what opened them
            onSearch();
            document.body.classList.add('nav-searching');
            setActiveItem(nav, 'search');
            searchInput.focus();
        });
    }

    closeSearchBtn.addEventListener('click', closeSearch);
    searchInput.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeSearch();
    });

    return { closeSearch };
}
