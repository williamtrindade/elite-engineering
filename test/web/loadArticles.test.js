import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LoadArticles } from '../../web/src/core/LoadArticles.js';
import { CachedFeedGateway } from '../../web/src/adapters/CachedFeedGateway.js';
import { LocalStorageStore } from '../../web/src/adapters/LocalStorageStore.js';
import { Company } from '../../web/src/core/Company.js';
import { Feed } from '../../web/src/core/Feed.js';
import { Article } from '../../web/src/core/Article.js';

const item = (title, pubDate) => ({ title, pubDate, link: `https://x/${title}`, excerpt: '', image: '', categories: [] });

// FeedGateway fake: answers from a map of url -> items, throws for unknown urls
const gateway = feeds => ({
    calls: [],
    async fetch(url, options) {
        this.calls.push({ url, options });
        if (!feeds[url]) throw new Error('down');
        return { feed: {}, items: feeds[url] };
    }
});

// In-memory stand-in for window.localStorage
const memoryStorage = () => {
    const data = {};
    return new Proxy(data, {
        get: (target, prop) => ({
            getItem: key => (key in target ? target[key] : null),
            setItem: (key, value) => { target[key] = String(value); },
            removeItem: key => { delete target[key]; }
        })[prop] ?? target[prop]
    });
};

const companies = [
    new Company({ id: 'a', name: 'A', feeds: [new Feed({ url: 'https://a/feed', categories: ['Eng'], limit: 5 })] }),
    new Company({ id: 'b', name: 'B', feeds: [new Feed({ url: 'https://b/feed' }), new Feed({ url: 'https://b/broken' })] })
];

test('LoadArticles merges every feed into Articles, newest first', async () => {
    const feeds = gateway({
        'https://a/feed': [item('a-old', '2026-01-01')],
        'https://b/feed': [item('b-new', '2026-03-01'), item('b-mid', '2026-02-01')]
    });

    const articles = await new LoadArticles(feeds).execute(companies);

    assert.deepEqual(articles.map(a => a.title), ['b-new', 'b-mid', 'a-old']);
    assert.ok(articles.every(a => a instanceof Article));
    assert.deepEqual([articles[0].companyId, articles[0].companyName], ['b', 'B']);
});

test('LoadArticles skips a broken feed and passes the feed filter along', async () => {
    const feeds = gateway({ 'https://a/feed': [item('a', '2026-01-01')], 'https://b/feed': [] });

    const articles = await new LoadArticles(feeds).execute(companies);

    assert.deepEqual(articles.map(a => a.title), ['a']);
    assert.deepEqual(feeds.calls.find(c => c.url === 'https://a/feed').options, { categories: ['Eng'], limit: 5 });
});

test('CachedFeedGateway reuses a stored feed and drops old cache versions', async () => {
    const storage = memoryStorage();
    storage.setItem('articles_v1_https://old', '{}');
    storage.setItem('theme', 'dark');
    const inner = gateway({ 'https://a/feed': [item('a', '2026-01-01')] });

    const cached = new CachedFeedGateway(inner, new LocalStorageStore(storage));
    await cached.fetch('https://a/feed');
    const second = await cached.fetch('https://a/feed');

    assert.equal(inner.calls.length, 1);
    assert.equal(second.items[0].title, 'a');
    assert.equal(storage.getItem('articles_v1_https://old'), null);
    assert.equal(storage.getItem('theme'), 'dark');
});

test('CachedFeedGateway keeps a feed until the next noon or midnight, then downloads it again', async () => {
    const storage = memoryStorage();
    const inner = gateway({ 'https://a/feed': [item('a', '2026-01-01')] });
    let now = new Date(2026, 11, 15, 23, 0);
    const store = new LocalStorageStore(storage);
    // The store checks expiry against the real clock, so read the expiry it was given
    const ttls = [];
    const recording = { get: k => store.get(k), set: (k, v, ttl) => { ttls.push(ttl); store.set(k, v, ttl); }, removeWhere: p => store.removeWhere(p) };

    const cached = new CachedFeedGateway(inner, recording, { now: () => now });
    await cached.fetch('https://a/feed');
    // Fetched at 23:00: good until midnight
    assert.deepEqual(ttls, [60]);

    // Opened at 11:00 the next day with nothing newer: downloaded again, good until noon
    now = new Date(2026, 11, 16, 11, 0);
    // (the store dropped the expired entry: simulate it, since its clock is the real one)
    for (const key of Object.keys(storage)) storage.removeItem(key);
    await cached.fetch('https://a/feed');
    assert.equal(inner.calls.length, 2);
    assert.deepEqual(ttls, [60, 60]);
});

// FeedGateway fake whose 'https://b/broken' feed only answers when the test says so
const withSlowFeed = () => {
    const slow = {};
    return {
        slow,
        async fetch(url) {
            if (url === 'https://b/broken') return new Promise(resolve => { slow.answer = resolve; });
            return { feed: {}, items: url === 'https://a/feed' ? [item('a', '2026-01-01')] : [item('b', '2026-02-01')] };
        }
    };
};

test('LoadArticles leaves out a feed slower than waitMs, so it cannot hold the page', async () => {
    const feeds = withSlowFeed();

    const articles = await new LoadArticles(feeds, { waitMs: 20 }).execute(companies);
    feeds.slow.answer({ feed: {}, items: [item('slow', '2026-03-01')] });
    await new Promise(resolve => setTimeout(resolve, 0));

    // What the page shows doesn't change when the slow feed arrives later
    assert.deepEqual(articles.map(a => a.title), ['b', 'a']);
});

test('LoadArticles keeps waiting past waitMs while no feed has arrived', async () => {
    const feeds = withSlowFeed();
    const onlySlow = [new Company({ id: 'b', name: 'B', feeds: [new Feed({ url: 'https://b/broken' })] })];

    const loading = new LoadArticles(feeds, { waitMs: 5 }).execute(onlySlow);
    await new Promise(resolve => setTimeout(resolve, 20));
    feeds.slow.answer({ feed: {}, items: [item('slow', '2026-03-01')] });

    assert.deepEqual((await loading).map(a => a.title), ['slow']);
});

test('LoadArticles waits for every feed when waitMs is Infinity (a shared Reels link)', async () => {
    const feeds = withSlowFeed();

    const loading = new LoadArticles(feeds, { waitMs: Infinity }).execute(companies);
    await new Promise(resolve => setTimeout(resolve, 20));
    feeds.slow.answer({ feed: {}, items: [item('slow', '2026-03-01')] });

    assert.deepEqual((await loading).map(a => a.title), ['slow', 'b', 'a']);
});

test('LoadArticles drops the images of a feed whose blog blocks them on other sites', async () => {
    const feeds = { async fetch() { return { feed: {}, items: [{ ...item('a', '2026-01-01'), image: 'https://a/cover.jpg' }] }; } };
    const blocked = [new Company({ id: 'a', name: 'A', feeds: [new Feed({ url: 'https://a/feed', images: false })] })];

    const [article] = await new LoadArticles(feeds).execute(blocked);

    assert.equal(article.image, '');
});

test('LoadArticles marks articles from embeddable feeds, so they open inside the site', async () => {
    const feeds = { async fetch() { return { feed: {}, items: [item('a', '2026-01-01')] }; } };
    const twoFeeds = [
        new Company({ id: 'a', name: 'A', feeds: [new Feed({ url: 'https://a/feed', embeddable: true })] }),
        new Company({ id: 'b', name: 'B', feeds: [new Feed({ url: 'https://b/feed' })] })
    ];

    const articles = await new LoadArticles(feeds).execute(twoFeeds);

    assert.deepEqual(articles.map(a => [a.companyId, a.embeddable]).sort(), [['a', true], ['b', false]]);
});
