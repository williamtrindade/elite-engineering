// What the search page finds: the query in the title or the excerpt, across every blog
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterArticles } from '../../web/src/core/filterArticles.js';

const article = (title, excerpt = '', companyId = 'cloudflare') => ({ title, excerpt, companyId });

const articles = [
    article('Cloudflare deploys protections against php2shell vulnerability', 'WAF rules for the new PHP flaws.'),
    article('Introducing full transaction detection', 'Correlates requests with responses to catch PHP2Shell exploits.'),
    article('Scaling storage for ChatGPT', 'How we built Habitat.', 'openai'),
    article('Untitled post', undefined, 'meta')
];

const titles = query => filterArticles(articles, { query }).map(a => a.title);

test('finds the query in the title or the excerpt, case-insensitively', () => {
    assert.deepEqual(titles('PHP2shell'), [
        'Cloudflare deploys protections against php2shell vulnerability',
        'Introducing full transaction detection'
    ]);
});

test('searches every blog', () => {
    assert.deepEqual(titles('habitat'), ['Scaling storage for ChatGPT']);
});

test('handles articles without an excerpt', () => {
    assert.deepEqual(titles('untitled'), ['Untitled post']);
});
