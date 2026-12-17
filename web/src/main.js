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
import { SearchPage } from './ui/SearchPage.js';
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

    ui.renderFilters();
    await appController.fetchAllData();

    // The field says how much there is to search; a page opened before the feeds arrived catches up
    if (state.allArticles.length) ui.DOM.searchInput.placeholder = `Search ${state.allArticles.length} posts`;
    searchPage.refresh();

    openSharedReel();
    openNavHash();
    openSharedSearch();
}

// Search links (?q=<query>, the WebSite SearchAction in index.html) open the search page with it
function openSharedSearch() {
    const query = parseSearchParam();
    if (!query) return;
    openSearchPage();
    searchPage.setQuery(query);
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
        openSearch: openSearchPage
    });
    if (followed) history.replaceState(null, '', window.location.pathname + window.location.search);
}

// Start

document.addEventListener('DOMContentLoaded', initApp);

/**
 * Search page: results are the same posts as the feed (save, share, open in the viewer).
 * It opens blank every time, so closing it clears the query.
 */
const searchPage = new SearchPage({
    input: ui.DOM.searchInput,
    clearBtn: ui.DOM.clearSearchBtn,
    status: document.getElementById('searchStatus'),
    results: document.getElementById('searchResults'),
    getArticles: () => state.allArticles,
    renderItem: article => ui.createGridCard(article)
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
        state.selectedCompanies = [];
        state.activeTopic = null;
        state.tab = 'latest';
        ui.renderFilters();
        ui.renderArticles();
    },
    onSearch: () => {
        closeOverlays();
        filterTray.close();
        // An entry in the history, so the phone's back gesture closes the page like any other
        if (window.location.hash !== '#search') history.pushState(null, '', '#search');
    },
    onClose: () => {
        searchPage.clear();
        // replaceState, not back(): back() is async and would undo a ?reel= set right after
        if (window.location.hash === '#search') history.replaceState(null, '', window.location.pathname + window.location.search);
    },
    page: 'home'
});

const openSearchPage = () => nav.querySelector('[data-nav-item="search"]').click();

// Back (gesture, button) while the search page is open closes it
window.addEventListener('popstate', () => {
    if (document.body.classList.contains('nav-searching') && window.location.hash !== '#search') bottomNav.closeSearch();
});

// The filter tray picks blogs for the feed and for Reels: it opens over Reels (which then
// restarts on the new selection), and closes the viewer and the search page first
filterTray = initFilterTray(document.getElementById('filterBtn'), document.getElementById('filterTray'), {
    doneBtn: document.getElementById('filterDoneBtn'),
    onOpen: () => {
        viewer.close();
        bottomNav.closeSearch();
    }
});
ui.onFilterChange = () => reels.reload();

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
