import { filterArticles } from '../core/filterArticles.js';
import { pickFeatured } from '../core/pickFeatured.js';
import { placeSponsors } from '../core/sponsorSlots.js';
import { Article } from '../core/Article.js';

// One sponsor slot after every AD_EVERY articles, in the grid and in Reels (see placeSponsors)
export const AD_EVERY = 8;

// Screen state: what is loaded and what the user picked (tab, company, topic, search)
export class StateSingleton {
    constructor() {
        if (StateSingleton._instance) {
            return StateSingleton._instance;
        }
        this._companies = [];
        this.sponsors = [];
        this._allArticles = [];
        // Blogs picked in the logo row (any number); empty = every blog
        this.selectedCompanies = [];
        this.activeTopic = null;
        // Feed tab: 'latest' (everything), 'following' (followed blogs) or 'saved' (reading list)
        this.tab = 'latest';
        // core/Library.js, set by main.js (saved, read and followed)
        this.library = null;
        this._searchQuery = '';
        this._isLoading = true;
        this._error = null;

        StateSingleton._instance = this;
    }

    get companies() {
        return this._companies;
    }

    set companies(value) {
        this._companies = value;
    }

    get allArticles() {
        return this._allArticles;
    }

    set allArticles(value) {
        this._allArticles = value;
    }

    // The reading list as articles: the live one when it's still in the feeds, else the saved copy
    get savedArticles() {
        const live = new Map(this._allArticles.map(a => [a.link, a]));
        return (this.library?.saved || []).map(s => live.get(s.link) || new Article(s));
    }

    // Articles of the current tab after the company, topic and search filters
    get filteredArticles() {
        const base = this.tab === 'saved' ? this.savedArticles : this._allArticles;
        // Following narrows the picked blogs to the followed ones (or, with none picked, is them)
        let companyIds = this.selectedCompanies.length ? this.selectedCompanies : null;
        if (this.tab === 'following') {
            const following = this.library?.following || [];
            companyIds = companyIds ? companyIds.filter(id => following.includes(id)) : following;
        }
        return filterArticles(base, {
            companyIds,
            topic: this.activeTopic,
            query: this._searchQuery
        });
    }

    // Featured section: only on the plain Latest view; any tab, filter or search shows just the feed
    get featuredArticles() {
        if (this.tab !== 'latest' || this.selectedCompanies.length || this.activeTopic || this._searchQuery) return [];
        return pickFeatured(this._allArticles);
    }

    // The grid leaves out what the Featured section already shows (Reels still uses filteredArticles)
    get gridArticles() {
        const featured = new Set(this.featuredArticles);
        return this.filteredArticles.filter(a => !featured.has(a));
    }

    // What the grid renders: its articles with the sponsor slots mixed in
    get gridItems() {
        return placeSponsors(this.gridArticles, this.sponsors, { placement: 'grid', every: AD_EVERY });
    }

    // Adds the blog to the picked ones, or takes it out if it was there
    toggleCompany(companyId) {
        this.selectedCompanies = this.selectedCompanies.includes(companyId)
            ? this.selectedCompanies.filter(id => id !== companyId)
            : [...this.selectedCompanies, companyId];
    }

    get searchQuery() {
        return this._searchQuery;
    }

    set searchQuery(value) {
        this._searchQuery = value;
    }

    get isLoading() {
        return this._isLoading;
    }

    set isLoading(value) {
        this._isLoading = value;
    }

    get error() {
        return this._error;
    }

    set error(value) {
        this._error = value;
    }

    get instance() {
        return this._instance;
    }

    set instance(value) {
        this._instance = value;
    }
}

export const state = new StateSingleton();