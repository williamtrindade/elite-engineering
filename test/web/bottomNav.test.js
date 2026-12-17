import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML, DOMParser } from 'linkedom';
import { followNavHash, initBottomNav, parseNavHash, setActiveItem } from '../../web/src/ui/BottomNav.js';

test('parseNavHash maps the nav hashes and ignores everything else', () => {
    assert.equal(parseNavHash('#reels'), 'reels');
    assert.equal(parseNavHash('#search'), 'search');
    assert.equal(parseNavHash(''), null);
    assert.equal(parseNavHash('#other'), null);
    assert.equal(parseNavHash('#Reels'), null);
});

// A document with the five nav items plus the search bar, and a fake window
const setup = ({ page = 'home', onSearch, onClose } = {}) => {
    const { document, window } = parseHTML(`<!doctype html><html><body>
        <div id="searchBar"><input id="searchInput"><button id="closeSearch"></button></div>
        <nav id="nav">
            <button data-nav-item="home"></button>
            <button data-nav-item="reels"></button>
            <button data-nav-item="search"></button>
            <button data-nav-item="advertise"></button>
            <button data-nav-item="filter"></button>
        </nav></body></html>`);
    const scrolls = [];
    window.scrollTo = options => scrolls.push(options);
    window.matchMedia = () => ({ matches: false });
    globalThis.window = window;
    globalThis.document = document;
    globalThis.MutationObserver = window.MutationObserver;

    const searchInput = document.getElementById('searchInput');
    let focused = 0;
    searchInput.focus = () => { focused += 1; };
    let homeCalls = 0;
    const nav = document.getElementById('nav');

    const controls = initBottomNav(nav, {
        searchBar: document.getElementById('searchBar'),
        searchInput,
        closeSearchBtn: document.getElementById('closeSearch'),
        onHome: () => { homeCalls += 1; },
        onSearch,
        onClose,
        page
    });
    const item = name => nav.querySelector(`[data-nav-item="${name}"]`);
    return { document, nav, item, controls, scrolls, searchInput, focused: () => focused, homeCalls: () => homeCalls };
};

test('setActiveItem marks only the chosen item, or none', () => {
    const { nav } = setup();

    setActiveItem(nav, 'search');
    const active = [...nav.querySelectorAll('[aria-current="page"]')];
    assert.equal(active.length, 1);
    assert.equal(active[0].dataset.navItem, 'search');
    assert.equal(nav.querySelectorAll('.is-active').length, 1);
    assert.ok(nav.querySelector('[data-nav-item="search"]').classList.contains('is-active'));

    setActiveItem(nav, null);
    assert.equal(nav.querySelectorAll('[aria-current]').length, 0);
    assert.equal(nav.querySelectorAll('.is-active').length, 0);
});

test('initBottomNav starts with the current page active', () => {
    const { item } = setup();
    assert.equal(item('home').getAttribute('aria-current'), 'page');
    assert.ok(item('home').classList.contains('is-active'));
});

test('search opens the search field at the top on every screen, closeSearch restores home', () => {
    const { document, item, controls, focused } = setup();

    item('search').click();
    assert.ok(document.body.classList.contains('nav-searching'));
    assert.ok(item('search').classList.contains('is-active'));
    assert.ok(!item('home').classList.contains('is-active'));
    assert.equal(focused(), 1);

    controls.closeSearch();
    assert.ok(!document.body.classList.contains('nav-searching'));
    assert.ok(item('home').classList.contains('is-active'));
});

test('Escape and the close button leave search mode', () => {
    const { document, item, searchInput } = setup();

    item('search').click();
    searchInput.dispatchEvent(new document.defaultView.Event('keydown'));
    assert.ok(document.body.classList.contains('nav-searching'));

    const event = new document.defaultView.Event('keydown');
    event.key = 'Escape';
    searchInput.dispatchEvent(event);
    assert.ok(!document.body.classList.contains('nav-searching'));

    item('search').click();
    document.getElementById('closeSearch').click();
    assert.ok(!document.body.classList.contains('nav-searching'));
});

test('home click calls onHome once and scrolls to the top', () => {
    const { item, homeCalls, scrolls } = setup();

    item('home').click();
    assert.equal(homeCalls(), 1);
    assert.deepEqual(scrolls, [{ top: 0, behavior: 'smooth' }]);
});

// Markup contract of the home page (parsed separately from the globals set above)
const page = new DOMParser().parseFromString(
    readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8'), 'text/html');

test('home page has the bottom nav with its five items in order, the filter last', () => {
    const nav = page.querySelector('#bottomNav');
    assert.ok(nav);
    assert.equal(nav.getAttribute('aria-label'), 'Main');
    const items = [...nav.querySelectorAll('[data-nav-item]')];
    assert.deepEqual(items.map(el => el.dataset.navItem), ['home', 'reels', 'search', 'advertise', 'filter']);
    for (const el of items) {
        assert.ok(el.classList.contains('bottom-nav-item'));
        assert.ok(el.getAttribute('aria-label')?.trim(), `${el.dataset.navItem} aria-label`);
        assert.ok(el.getAttribute('title')?.trim(), `${el.dataset.navItem} title`);
        assert.equal(el.textContent.trim(), '', `${el.dataset.navItem} is icon-only`);
    }
});

test('reels and filter buttons live in the nav, the theme in the top bar, advertise is a link', () => {
    assert.ok(page.querySelector('#bottomNav #reelsBtn'));
    assert.ok(page.querySelector('#bottomNav #filterBtn'));
    assert.equal(page.querySelector('header #reelsBtn'), null);
    assert.ok(page.querySelector('header#topBar #themeBtn'));
    assert.equal(page.querySelector('#bottomNav #themeBtn'), null);
    const advertise = page.querySelector('[data-nav-item="advertise"]');
    assert.equal(advertise.tagName, 'A');
    assert.equal(advertise.getAttribute('href'), 'advertise');
});

test('back-to-top button is gone and the search page holds the search bar, input and close button', () => {
    assert.equal(page.querySelector('#backToTopBtn'), null);
    const bar = page.querySelector('#searchScreen #searchBar');
    assert.ok(bar.querySelector('#searchInput'));
    assert.ok(bar.querySelector('#closeSearchBtn'));
});

test('the sticky top bar holds only the wordmark and the theme button', () => {
    const top = page.querySelector('header#topBar');
    assert.ok(top.classList.contains('top-bar'));
    // The full description stays in the h1 for screen readers and crawlers; the wordmark is what shows
    const h1 = top.querySelector('h1');
    assert.match(h1.textContent, /best engineering articles/);
    assert.equal(h1.querySelector('[aria-hidden="true"]').textContent.trim(), 'Elite Engineering');
    assert.equal(top.querySelector('#filterContainer'), null);
    assert.ok(!top.querySelector('#searchBar'), 'no search bar in the top bar');
});

test('the filter tray holds the blogs in a vertical list, scrolled with a finger', () => {
    const tray = page.querySelector('#filterTray');
    assert.ok(tray);
    assert.equal(page.querySelector('#filterBtn').getAttribute('aria-controls'), 'filterTray');
    const list = tray.querySelector('#filterContainer');
    assert.ok(list.classList.contains('filter-list'));
    // No sideways row any more: no arrows, nothing for filterScroll.js
    assert.equal(tray.querySelector('.filter-arrow'), null);
    assert.ok(tray.querySelector('#filterDoneBtn'));
});

test('closing search with focus inside hands focus back to the nav search button', () => {
    const { document, item, searchInput } = setup();
    let navFocus = 0;
    item('search').focus = () => { navFocus += 1; };
    Object.defineProperty(document, 'activeElement', { get: () => searchInput, configurable: true });

    item('search').click();
    document.getElementById('closeSearch').click();
    assert.equal(navFocus, 1);
});

test('followNavHash opens Reels only when there are articles, and search on #search', () => {
    const calls = [];
    const actions = { openReels: () => calls.push('reels'), openSearch: () => calls.push('search') };

    assert.equal(followNavHash('#reels', { ...actions, canOpenReels: false }), true);
    assert.deepEqual(calls, []);
    followNavHash('#reels', { ...actions, canOpenReels: true });
    followNavHash('#search', { ...actions, canOpenReels: false });
    assert.deepEqual(calls, ['reels', 'search']);
    assert.equal(followNavHash('#other', { ...actions, canOpenReels: true }), false);
    assert.deepEqual(calls, ['reels', 'search']);
});

// Body class changes reach the nav through a MutationObserver, which reports on the next microtask
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('the nav stays up in Reels with Reels active, and goes back to the page after', async () => {
    const { document, item } = setup();

    document.body.classList.add('reels-open');
    await tick();
    assert.ok(item('reels').classList.contains('is-active'));
    assert.ok(!item('home').classList.contains('is-active'));

    document.body.classList.remove('reels-open');
    await tick();
    assert.ok(item('home').classList.contains('is-active'));
});

test('search runs onSearch (closing Reels or the viewer) before it focuses the field', () => {
    const order = [];
    const { item, searchInput } = setup({ onSearch: () => order.push('onSearch') });
    searchInput.focus = () => order.push('focus');

    item('search').click();
    assert.deepEqual(order, ['onSearch', 'focus']);
});

test('closing search calls onClose once, and only when it was open', () => {
    let closes = 0;
    const { item, controls } = setup({ onClose: () => { closes += 1; } });
    controls.closeSearch();
    assert.equal(closes, 0);
    item('search').click();
    controls.closeSearch();
    assert.equal(closes, 1);
});
