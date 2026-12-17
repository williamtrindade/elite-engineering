import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { SearchPage } from '../../web/src/ui/SearchPage.js';

const article = (title, excerpt = '') => ({ title, excerpt, companyId: 'meta', link: title });

const setup = (articles = [article('Kafka at Uber'), article('Serving LLMs', 'inference with Kafka'), article('Swift 6.4')]) => {
    const { document, window } = parseHTML(`<!doctype html><html><body>
        <input id="q"><button id="clear" class="hidden"></button>
        <p id="status"></p><div id="results"></div>
        </body></html>`);
    globalThis.document = document;
    const page = new SearchPage({
        input: document.getElementById('q'),
        clearBtn: document.getElementById('clear'),
        status: document.getElementById('status'),
        results: document.getElementById('results'),
        getArticles: () => articles,
        renderItem: a => Object.assign(document.createElement('article'), { textContent: a.title }),
        debounceMs: 0
    });
    const $ = id => document.getElementById(id);
    const shown = () => [...$('results').querySelectorAll('article')].map(el => el.textContent);
    return { document, window, page, $, shown };
};

test('opens blank: no results and no status until something is typed', () => {
    const { $, shown } = setup();
    assert.deepEqual(shown(), []);
    assert.equal($('status').textContent, '');
});

test('typing shows the matches and how many there are', () => {
    const { page, $, shown } = setup();
    page.search('kafka');
    assert.deepEqual(shown(), ['Kafka at Uber', 'Serving LLMs']);
    assert.equal($('status').textContent, '2 posts');
});

test('a query with no match says so', () => {
    const { page, $, shown } = setup();
    page.search('rust');
    assert.deepEqual(shown(), []);
    assert.match($('status').textContent, /No posts match/);
});

test('clearing goes back to blank, and the erase button shows only with text', () => {
    const { page, $, shown } = setup();
    page.setQuery('swift');
    assert.equal($('q').value, 'swift');
    assert.ok(!$('clear').classList.contains('hidden'));
    assert.deepEqual(shown(), ['Swift 6.4']);

    page.clear();
    assert.equal($('q').value, '');
    assert.ok($('clear').classList.contains('hidden'));
    assert.deepEqual(shown(), []);
    assert.equal($('status').textContent, '');
});

test('the input searches as you type (after the debounce)', async () => {
    const { window, $, shown } = setup();
    $('q').value = 'llms';
    $('q').dispatchEvent(new window.Event('input'));
    await new Promise(r => setTimeout(r, 5));
    assert.deepEqual(shown(), ['Serving LLMs']);
});

test('the erase button clears the query', () => {
    const { page, $, shown } = setup();
    page.setQuery('swift');
    $('clear').click();
    assert.equal($('q').value, '');
    assert.deepEqual(shown(), []);
});
