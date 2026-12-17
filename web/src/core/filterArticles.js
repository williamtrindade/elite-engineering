import { topicsOf } from './topics.js';

/**
 * Articles of a set of companies (companyIds: the picked blogs, the followed ones), in one study
 * topic, and whose title or excerpt contains the query, case-insensitively. Every criterion left
 * out keeps everything.
 */
export function filterArticles(articles, { companyIds = null, topic = null, query = '' } = {}) {
    let result = articles;

    if (companyIds) {
        const ids = new Set(companyIds);
        result = result.filter(a => ids.has(a.companyId));
    }

    if (topic) {
        result = result.filter(a => topicsOf(a).includes(topic));
    }

    if (query) {
        const lowered = query.toLowerCase();
        result = result.filter(a =>
            a.title.toLowerCase().includes(lowered) ||
            (a.excerpt || '').toLowerCase().includes(lowered)
        );
    }

    return result;
}
