import { minutesUntilNextRefresh } from '../core/refreshSchedule.js';

// Bump when the cached shape changes, so stale entries are dropped
// (v5: entries now expire at the next noon or midnight instead of after 12 hours)
const CACHE_PREFIX = 'articles_v5_';

/**
 * Decorator: keeps each parsed feed in a KeyValueStore until the next noon or midnight
 * (core/refreshSchedule.js), so reloads in between don't hit the API again.
 *
 * @implements {import('../ports.js').FeedGateway}
 */
export class CachedFeedGateway {
    /**
     * @param {import('../ports.js').FeedGateway} gateway
     * @param {import('../ports.js').KeyValueStore} store
     * @param {{ now?: () => Date }} [options]  the clock, injectable for tests
     */
    constructor(gateway, store, { now = () => new Date() } = {}) {
        this.gateway = gateway;
        this.store = store;
        this.now = now;
        store.removeWhere(key => key.startsWith('articles_') && !key.startsWith(CACHE_PREFIX));
    }

    async fetch(url, options = {}) {
        // The filter is part of the key, so changing it in companies.js isn't hidden by the cache
        const filter = options.categories || options.limit ? JSON.stringify([options.categories, options.limit]) : '';
        const cacheKey = `${CACHE_PREFIX}${url}${filter}`;
        const cachedData = this.store.get(cacheKey);

        if (cachedData) {
            console.log(`⚡ Loading from cache: ${url}`);
            return cachedData;
        }

        const data = await this.gateway.fetch(url, options);
        this.store.set(cacheKey, data, minutesUntilNextRefresh(this.now()));
        return data;
    }
}
