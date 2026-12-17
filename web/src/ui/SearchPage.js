import { filterArticles } from '../core/filterArticles.js';
import { renderInBatches } from './renderInBatches.js';

// Searching hundreds of posts on every key is wasted work: wait for a short pause in typing
const DEBOUNCE_MS = 150;

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The search page: a screen of its own that opens blank and lists the posts matching what's
 * typed, across every blog (the home feed's tab, blogs and topic don't apply here).
 * Opening and closing it is the bottom nav's job (body.nav-searching, see BottomNav.js).
 */
export class SearchPage {
    /**
     * @param {object} options
     * @param {HTMLInputElement} options.input
     * @param {HTMLElement} options.clearBtn     erases the text; shown only when there is some
     * @param {HTMLElement} options.status       "12 posts" or "No posts match …"
     * @param {HTMLElement} options.results
     * @param {() => Array} options.getArticles  read on every search, so it sees the loaded feeds
     * @param {(article: any) => Node} options.renderItem
     */
    constructor({ input, clearBtn, status, results, getArticles, renderItem, debounceMs = DEBOUNCE_MS, Observer }) {
        Object.assign(this, { input, clearBtn, status, results, getArticles, renderItem, debounceMs, Observer });

        input.addEventListener('input', () => {
            this.toggleClear();
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.search(input.value), this.debounceMs);
        });
        clearBtn.addEventListener('click', () => {
            this.clear();
            input.focus?.();
        });
    }

    toggleClear() {
        this.clearBtn.classList.toggle('hidden', this.input.value.length === 0);
    }

    search(rawQuery) {
        const query = rawQuery.trim();
        this.batches?.stop();
        this.results.innerHTML = '';

        if (!query) {
            this.status.textContent = '';
            return [];
        }

        const matches = filterArticles(this.getArticles(), { query });
        this.status.textContent = matches.length
            ? plural(matches.length, 'post')
            : `No posts match “${query}”. Try a shorter word or another spelling.`;
        if (matches.length) {
            this.batches = renderInBatches(this.results, matches, this.renderItem,
                this.Observer ? { Observer: this.Observer } : {});
        }
        return matches;
    }

    // Fill the field and search right away (a ?q= link, or new feeds while the page is open)
    setQuery(query) {
        clearTimeout(this.timer);
        this.input.value = query;
        this.toggleClear();
        return this.search(query);
    }

    clear() {
        this.setQuery('');
    }

    // The current query again, e.g. once the feeds finish loading
    refresh() {
        return this.search(this.input.value);
    }
}
