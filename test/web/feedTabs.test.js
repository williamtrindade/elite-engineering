import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../../web/src/ui/state.js';
import { Library } from '../../web/src/core/Library.js';

const store = () => {
    const data = new Map();
    return { get: k => data.get(k) ?? null, set: (k, v) => data.set(k, v), removeWhere() {} };
};
const article = (link, companyId, title = link, image = '') =>
    ({ link, companyId, title, excerpt: '', categories: [], image, timestamp: 1, companyName: companyId });

beforeEach(() => {
    state.allArticles = [article('a', 'uber', 'Kafka at Uber'), article('b', 'meta'), article('c', 'lyft')];
    state.library = new Library(store());
    state.selectedCompanies = [];
    state.activeTopic = null;
    state.searchQuery = '';
    state.tab = 'latest';
});

const links = () => state.filteredArticles.map(a => a.link);

test('Latest shows every article', () => {
    assert.deepEqual(links(), ['a', 'b', 'c']);
});

test('Following shows only followed blogs', () => {
    state.tab = 'following';
    assert.deepEqual(links(), []);
    state.library.toggleFollow('lyft');
    assert.deepEqual(links(), ['c']);
});

test('Saved shows the reading list, including posts no longer in the feeds', () => {
    state.library.toggleSave(article('b', 'meta'));
    state.library.toggleSave(article('gone', 'meta', 'Old post'));
    state.tab = 'saved';
    assert.deepEqual(links(), ['gone', 'b']);
    // The live article is used when there is one, so it keeps its methods (isNew)
    assert.equal(state.filteredArticles[1], state.allArticles[1]);
});

test('a topic narrows any tab', () => {
    state.activeTopic = 'data';
    assert.deepEqual(links(), ['a']);
});

test('Featured shows only on the plain Latest view', () => {
    state.allArticles = [article('a', 'uber', 'A', 'x.png')];
    assert.equal(state.featuredArticles.length, 1);
    state.activeTopic = 'data';
    assert.equal(state.featuredArticles.length, 0);
    state.activeTopic = null;
    state.tab = 'saved';
    assert.equal(state.featuredArticles.length, 0);
});

test('several blogs at once: posts from any of them', () => {
    state.selectedCompanies = ['uber', 'lyft'];
    assert.deepEqual(links(), ['a', 'c']);
});

test('Following with blogs picked shows the picked ones you follow', () => {
    state.library.toggleFollow('uber');
    state.library.toggleFollow('meta');
    state.tab = 'following';
    state.selectedCompanies = ['uber', 'lyft'];
    assert.deepEqual(links(), ['a']);
});

test('toggleCompany adds and removes one blog, keeping the others', () => {
    state.toggleCompany('meta');
    state.toggleCompany('uber');
    assert.deepEqual(state.selectedCompanies, ['meta', 'uber']);
    state.toggleCompany('meta');
    assert.deepEqual(state.selectedCompanies, ['uber']);
});
