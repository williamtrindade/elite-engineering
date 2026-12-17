import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS, topicsOf } from '../../web/src/core/topics.js';
import { filterArticles } from '../../web/src/core/filterArticles.js';

const article = (title, { excerpt = '', categories = [], companyId = 'meta' } = {}) =>
    ({ title, excerpt, categories, companyId });

test('every topic has an id, a label and keywords', () => {
    for (const topic of TOPICS) {
        assert.ok(topic.id && topic.label && topic.keywords.length, topic.id);
    }
});

test('finds topics in the title, the excerpt and the categories', () => {
    assert.deepEqual(topicsOf(article('Serving LLMs at scale')), ['ai', 'infra']);
    assert.deepEqual(topicsOf(article('Untitled', { excerpt: 'A new Kafka pipeline' })), ['data']);
    assert.deepEqual(topicsOf(article('Untitled', { categories: ['Security'] })), ['security']);
});

test('matches whole words only', () => {
    // "said" holds "ai", "maintain" holds "ai" too: neither is about AI
    assert.deepEqual(topicsOf(article('What the maintainer said')), []);
});

test('a language is not a platform: Swift is a language, not mobile', () => {
    assert.deepEqual(topicsOf(article('Swift 6.4 released')), ['languages']);
});

test('handles articles without excerpt or categories', () => {
    assert.deepEqual(topicsOf({ title: 'Android app startup' }), ['mobile']);
});

test('filterArticles keeps one topic', () => {
    const articles = [article('Serving LLMs'), article('Kafka at Uber'), article('Untitled')];
    assert.deepEqual(filterArticles(articles, { topic: 'data' }).map(a => a.title), ['Kafka at Uber']);
});

test('filterArticles keeps a set of companies (the Following tab)', () => {
    const articles = [article('A', { companyId: 'meta' }), article('B', { companyId: 'uber' }), article('C', { companyId: 'lyft' })];
    assert.deepEqual(filterArticles(articles, { companyIds: ['uber', 'lyft'] }).map(a => a.title), ['B', 'C']);
    assert.deepEqual(filterArticles(articles, { companyIds: [] }).map(a => a.title), []);
});
