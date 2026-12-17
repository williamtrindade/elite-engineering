// Composition root: the only module that picks implementations and reads config/data.
// Swapping an adapter (e.g. another FeedGateway) is a change here, nowhere else.
import { API_BASE } from '../config.js';
import { companiesList } from '../data/companies.js';
import { sponsors } from '../data/sponsors.js';
import { LoadArticles } from './core/LoadArticles.js';
import { Library } from './core/Library.js';
import { ApiFeedGateway } from './adapters/ApiFeedGateway.js';
import { CachedFeedGateway } from './adapters/CachedFeedGateway.js';
import { LocalStorageStore } from './adapters/LocalStorageStore.js';
import { state } from './ui/state.js';
import { UI } from './ui/UI.js';
import { AppController } from './ui/AppController.js';
import { ReelsUI } from './ui/ReelsUI.js';
import { ArticleViewer } from './ui/ArticleViewer.js';
import { parseReelParam, parseSearchParam } from './ui/ShareLink.js';
import { followNavHash, initBottomNav } from './ui/BottomNav.js';
import { initFilterTray } from './ui/FilterTray.js';
import { initColorScheme } from './ui/ColorScheme.js';

const viewer = new ArticleViewer();
const ui = new UI(viewer);
const reels = new ReelsUI(viewer);

// Initialize Application
async function initApp() {
    state.companies = companiesList;
    state.sponsors = sponsors;
    state.library = new Library(new LocalStorageStore());

    const feedGateway = new CachedFeedGateway(new ApiFeedGateway(API_BASE), new LocalStorageStore());
    // A shared Reels link waits for every feed: the article may be in a slow one
    const loadArticles = new LoadArticles(feedGateway, parseReelParam() ? { waitMs: Infinity } : {});
    const appController = new AppController(loadArticles, ui);

    const sharedQuery = parseSearchParam();
    ui.DOM.searchInput.value = sharedQuery;
    applySearch(sharedQuery);

    ui.renderFilters();
    await appController.fetchAllData();

    openSharedReel();
    openNavHash();
}

/**
 * Shared links (?reel=<article link>) open straight into Reels on that article.
 * If it's no longer in the feeds, drop the param and stay on the home page.
 */
function openSharedReel() {
    const sharedLink = parseReelParam();
    if (!sharedLink) return;

    const article = state.allArticles.find(a => a.link === sharedLink);

    if (article) {
        reels.open(article);
    } else {
        const url = new URL(window.location.href);
        url.searchParams.delete('reel');
        history.replaceState(null, '', url);
    }
}

// ./#reels and ./#search from the advertise page's nav (see followNavHash)
function openNavHash() {
    const followed = followNavHash(window.location.hash, {
        canOpenReels: !ui.DOM.reelsBtn.disabled,
        openReels: () => reels.open(),
        openSearch: () => nav.querySelector('[data-nav-item="search"]').click()
    });
    if (followed) history.replaceState(null, '', window.location.pathname + window.location.search);
}

// Start

document.addEventListener('DOMContentLoaded', initApp);

/**
 * Search links (?q=<query>) start with the search applied; the input keeps it in sync after that.
 */
function applySearch(query) {
    state.searchQuery = query;
    ui.DOM.clearSearchBtn.classList.toggle('hidden', query.length === 0);
}

// Re-rendering the grid is heavy, so wait for a pause in typing instead of doing it per key
const SEARCH_DEBOUNCE_MS = 200;
let searchTimer;

ui.DOM.searchInput.addEventListener('input', (e) => {
    applySearch(e.target.value.trim());

    clearTimeout(searchTimer);
    // Render directly without full updateUI to avoid re-rendering filters unnecessarily
    searchTimer = setTimeout(() => ui.renderArticles(), SEARCH_DEBOUNCE_MS);
});

/**
 * Clear Search
 */
function clearSearch() {
    clearTimeout(searchTimer);
    ui.DOM.searchInput.value = '';
    state.searchQuery = '';
    ui.DOM.clearSearchBtn.classList.add('hidden');
}

ui.DOM.clearSearchBtn.addEventListener('click', () => {
    clearSearch();
    ui.renderArticles();
});

/**
 * Bottom nav: it stays up over Reels and the viewer, so Home and Search close them first.
 * Home goes back to the unfiltered home view (renderFilters also resets the accent color).
 */
const nav = document.getElementById('bottomNav');

function closeOverlays() {
    viewer.close();
    reels.close();
}

// Declared before the nav: its Home and Search close the tray
let filterTray;

const bottomNav = initBottomNav(nav, {
    searchBar: document.getElementById('searchBar'),
    searchInput: ui.DOM.searchInput,
    closeSearchBtn: document.getElementById('closeSearchBtn'),
    onHome: () => {
        closeOverlays();
        bottomNav.closeSearch();
        filterTray.close();
        clearSearch();
        state.selectedCompanies = [];
        state.activeTopic = null;
        state.tab = 'latest';
        ui.renderFilters();
        ui.renderArticles();
    },
    onSearch: () => {
        closeOverlays();
        filterTray.close();
    },
    page: 'home'
});

// The filter tray picks blogs for the feed, so it closes what covers the feed first
filterTray = initFilterTray(document.getElementById('filterBtn'), document.getElementById('filterTray'), {
    doneBtn: document.getElementById('filterDoneBtn'),
    onOpen: () => {
        closeOverlays();
        bottomNav.closeSearch();
    }
});

/**
 * Reels Mode. Already in Reels, the button does nothing (it's the current place, as in Instagram)
 */
ui.DOM.reelsBtn.addEventListener('click', () => {
    if (reels.isOpen) return;
    viewer.close();
    bottomNav.closeSearch();
    filterTray.close();
    reels.open();
});

initColorScheme(document.getElementById('themeBtn'));
