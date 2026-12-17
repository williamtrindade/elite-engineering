/**
 * Study topics: broad areas a reader can follow across every blog. Feeds tag posts with their own
 * categories (or none), so a topic is found by whole-word keywords in the title, excerpt and
 * categories instead. An article can be in several topics, or in none.
 */
export const TOPICS = [
    {
        id: 'ai', short: 'AI', label: 'AI & machine learning',
        keywords: ['ai', 'ml', 'llm', 'llms', 'genai', 'machine learning', 'model', 'models', 'agent', 'agents', 'agentic',
            'inference', 'training', 'neural', 'transformer', 'transformers', 'gemini', 'copilot', 'gpt', 'rag', 'embeddings']
    },
    {
        id: 'infra', short: 'Infra', label: 'Infrastructure',
        keywords: ['infrastructure', 'kubernetes', 'cloud', 'distributed', 'scale', 'scaling', 'storage', 'database', 'databases',
            'network', 'networking', 'serverless', 'datacenter', 'compute', 'reliability', 'sre', 'observability', 'latency', 'serving']
    },
    {
        id: 'data', short: 'Data', label: 'Data',
        keywords: ['data', 'analytics', 'pipeline', 'pipelines', 'spark', 'kafka', 'warehouse', 'bigquery', 'sql', 'etl', 'streaming']
    },
    {
        id: 'security', short: 'Security', label: 'Security & privacy',
        keywords: ['security', 'privacy', 'vulnerability', 'vulnerabilities', 'authentication', 'encryption', 'threat', 'threats',
            'cyber', 'attack', 'attacks', 'anonymization', 'anonymizing', 'malware', 'compliance']
    },
    {
        id: 'web', short: 'Web', label: 'Web & frontend',
        keywords: ['frontend', 'web', 'browser', 'browsers', 'javascript', 'typescript', 'css', 'react', 'design system', 'accessibility']
    },
    {
        id: 'mobile', short: 'Mobile', label: 'Mobile',
        keywords: ['ios', 'android', 'mobile', 'iphone', 'ipad']
    },
    {
        id: 'languages', short: 'Languages', label: 'Languages & compilers',
        keywords: ['swift', 'kotlin', 'rust', 'python', 'java', 'golang', 'compiler', 'compilers', 'llvm', 'webassembly', 'wasm',
            'programming language', 'programming languages']
    },
    {
        id: 'culture', short: 'Culture', label: 'Careers & culture',
        keywords: ['career', 'careers', 'culture', 'company-culture', 'hiring', 'leadership', 'interview', 'interviews', 'mentorship']
    }
];

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One regex per topic. \b alone splits "company-culture" and misses accented words, so the
// boundaries are "not a letter, digit or hyphen" on each side.
const MATCHERS = TOPICS.map(topic => ({
    id: topic.id,
    regex: new RegExp(`(?<![\\p{L}\\p{N}-])(?:${topic.keywords.map(escape).join('|')})(?![\\p{L}\\p{N}-])`, 'iu')
}));

export function topicsOf(article) {
    const text = [article.title, article.excerpt || '', ...(article.categories || [])].join(' \n ');
    return MATCHERS.filter(m => m.regex.test(text)).map(m => m.id);
}
