const KEY = 'library:v1';
// The store expires entries; the reader's library should outlive any visit
const TEN_YEARS_IN_MINUTES = 10 * 365 * 24 * 60;
// Read marks only dim cards and count the week, so old ones can go
const MAX_READ = 1000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// What a saved card needs to render after the post has left the feeds
const snapshot = a => ({
    link: a.link, title: a.title, excerpt: a.excerpt || '', image: a.image || '', pubDate: a.pubDate,
    timestamp: a.timestamp || 0, companyId: a.companyId, companyName: a.companyName,
    categories: a.categories || [], embeddable: Boolean(a.embeddable)
});

/**
 * The reader's own corner, kept in the browser: saved posts (a reading list), posts already
 * read and the blogs they follow. Storing is best effort, like every KeyValueStore.
 */
export class Library {
    /** @param {import('../ports.js').KeyValueStore} store */
    constructor(store) {
        this.store = store;
        let data = null;
        try { data = store.get(KEY); } catch { /* blocked storage: start empty */ }
        this._saved = data?.saved || [];
        this._read = data?.read || {};
        this._following = data?.following || [];
    }

    get saved() {
        return this._saved;
    }

    get following() {
        return this._following;
    }

    isSaved(link) {
        return this._saved.some(s => s.link === link);
    }

    /** @returns {boolean} whether it is saved now */
    toggleSave(article) {
        const wasSaved = this.isSaved(article.link);
        this._saved = wasSaved
            ? this._saved.filter(s => s.link !== article.link)
            : [snapshot(article), ...this._saved];
        this.persist();
        return !wasSaved;
    }

    isRead(link) {
        return link in this._read;
    }

    markRead(link, now = Date.now()) {
        this._read[link] = now;
        const links = Object.keys(this._read);
        if (links.length > MAX_READ) {
            links.sort((a, b) => this._read[a] - this._read[b])
                .slice(0, links.length - MAX_READ)
                .forEach(old => delete this._read[old]);
        }
        this.persist();
    }

    readThisWeek(now = Date.now()) {
        return Object.values(this._read).filter(at => now - at < WEEK_MS).length;
    }

    isFollowing(companyId) {
        return this._following.includes(companyId);
    }

    /** @returns {boolean} whether it is followed now */
    toggleFollow(companyId) {
        const was = this.isFollowing(companyId);
        this._following = was
            ? this._following.filter(id => id !== companyId)
            : [...this._following, companyId];
        this.persist();
        return !was;
    }

    persist() {
        try {
            this.store.set(KEY, { saved: this._saved, read: this._read, following: this._following }, TEN_YEARS_IN_MINUTES);
        } catch { /* storing is optional */ }
    }
}
