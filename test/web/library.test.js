import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Library } from '../../web/src/core/Library.js';

// In-memory KeyValueStore
function memoryStore() {
    const data = new Map();
    return {
        data,
        get: key => data.get(key) ?? null,
        set: (key, value) => data.set(key, structuredClone(value)),
        removeWhere: () => {}
    };
}

const article = (link, extra = {}) => ({
    link, title: `Post ${link}`, excerpt: '', image: '', pubDate: '', timestamp: 1,
    companyId: 'meta', companyName: 'Meta', categories: [], embeddable: false, ...extra
});

test('saves and unsaves an article, newest first', () => {
    const library = new Library(memoryStore());
    assert.equal(library.toggleSave(article('a')), true);
    library.toggleSave(article('b'));

    assert.ok(library.isSaved('a'));
    assert.deepEqual(library.saved.map(s => s.link), ['b', 'a']);

    assert.equal(library.toggleSave(article('a')), false);
    assert.equal(library.isSaved('a'), false);
});

test('a saved article keeps what the card needs, even after it leaves the feeds', () => {
    const library = new Library(memoryStore());
    library.toggleSave(article('a', { title: 'Kept', companyName: 'Meta' }));
    assert.equal(library.saved[0].title, 'Kept');
    assert.equal(library.saved[0].companyName, 'Meta');
});

test('follows and unfollows companies', () => {
    const library = new Library(memoryStore());
    library.toggleFollow('uber');
    library.toggleFollow('lyft');
    library.toggleFollow('uber');
    assert.deepEqual(library.following, ['lyft']);
    assert.ok(library.isFollowing('lyft'));
});

test('counts what was read in the last 7 days', () => {
    const now = Date.UTC(2026, 11, 16);
    const day = 24 * 60 * 60 * 1000;
    const library = new Library(memoryStore());
    library.markRead('a', now - 8 * day);
    library.markRead('b', now - day);
    library.markRead('c', now);

    assert.ok(library.isRead('a'));
    assert.equal(library.readThisWeek(now), 2);
});

test('survives a reload through the store', () => {
    const store = memoryStore();
    const first = new Library(store);
    first.toggleSave(article('a'));
    first.toggleFollow('uber');
    first.markRead('a');

    const second = new Library(store);
    assert.ok(second.isSaved('a'));
    assert.ok(second.isFollowing('uber'));
    assert.ok(second.isRead('a'));
});

test('starts empty when the store is unreadable or throws', () => {
    const broken = { get() { throw new Error('blocked'); }, set() {}, removeWhere() {} };
    const library = new Library(broken);
    assert.deepEqual(library.saved, []);
    assert.equal(library.toggleSave(article('a')), true);
});
