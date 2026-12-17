import { state } from './state.js';
import { escapeHtml, formatDate, timeAgo } from './format.js';
import { Theme } from './Theme.js';
import { createArticleMedia } from './ArticleMedia.js';
import { createSponsorGridCard } from './SponsorCard.js';
import { flyOut, opensInside } from './cardMotion.js';
import { renderInBatches } from './renderInBatches.js';
import { buildReelUrl } from './ShareLink.js';
import { TOPICS, topicsOf } from '../core/topics.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const TOAST_MS = 2200;
// Logos of who posted today in the briefing; the rest is "+N"
const MAX_FACES = 9;
const MAX_BLOGS = 8;

// Hover hint on desktop, the same symbols as the motion: ⤢ grows into the site, ↗ leaves for the blog
// Mouse only: on touch, pointerdown also starts every scroll, so the arrow would flash on each one
const flyOutOnPress = (card, article) => card.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button === 0 && !opensInside(article, event)) flyOut(card);
});

const cardCorner = (article) => Object.assign(document.createElement('span'), {
    className: 'card-corner',
    ariaHidden: 'true',
    innerHTML: `<i class="fas ${article.embeddable ? 'fa-up-right-and-down-left-from-center' : 'fa-arrow-up-right-from-square'}"></i>`
});

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const logoImg = (company, name, className) => `<img src="static/${company?.logo}" alt="" class="${className} ${company?.whiteLogo ? 'logo-white' : ''}"
    onerror="this.src='https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&color=fff&size=64'">`;

export class UI {
    /**
     * @param {import('./ArticleViewer.js').ArticleViewer} viewer  opens posts inside the site when their blog allows it
     */
    constructor(viewer) {
        this.viewer = viewer;
        this.DOM.feedTabs.addEventListener('click', (event) => {
            const tab = event.target.closest('[data-tab]')?.dataset.tab;
            if (!tab || tab === state.tab) return;
            state.tab = tab;
            this.renderArticles();
        });
        this.watchTabsStuck();
    }

    // The tabs blend into the page (and its glow) until they stick under the top bar; only then
    // they get a background, so the posts scrolling under them don't show through the text
    watchTabsStuck() {
        const tabs = this.DOM.feedTabs;
        if (!tabs || !globalThis.IntersectionObserver) return;
        const sentinel = document.createElement('div');
        sentinel.className = 'feed-tabs-sentinel';
        sentinel.setAttribute('aria-hidden', 'true');
        tabs.before(sentinel);
        // Where they stick: their CSS top (the top bar's height, safe area included)
        const stickTop = parseFloat(getComputedStyle(tabs).top) || 0;
        new IntersectionObserver(([entry]) => {
            tabs.classList.toggle('is-stuck', !entry.isIntersecting && entry.boundingClientRect.top < stickTop + 1);
        }, { rootMargin: `-${Math.ceil(stickTop)}px 0px 0px 0px` }).observe(sentinel);
    }

     DOM = {
        searchInput: document.getElementById('searchInput'),
        clearSearchBtn: document.getElementById('clearSearchBtn'),
        filterContainer: document.getElementById('filterContainer'),
        articlesGrid: document.getElementById('articlesGrid'),
        featuredSection: document.getElementById('featuredSection'),
        featuredGrid: document.getElementById('featuredGrid'),
        loadingState: document.getElementById('loadingState'),
        errorState: document.getElementById('errorState'),
        emptyState: document.getElementById('emptyState'),
        errorMessage: document.getElementById('errorMessage'),
        reelsBtn: document.getElementById('reelsBtn'),
        briefing: document.getElementById('briefing'),
        briefingLine: document.getElementById('briefingLine'),
        briefingFaces: document.getElementById('briefingFaces'),
        topicList: document.getElementById('topicList'),
        topicChips: document.getElementById('topicChips'),
        feedTabs: document.getElementById('feedTabs'),
        feedScope: document.getElementById('feedScope'),
        weekSummary: document.getElementById('weekSummary'),
        blogList: document.getElementById('blogList'),
        toast: document.getElementById('homeToast')
    };

    refresh() {
        if (state.isLoading || state.error) {
            this.DOM.reelsBtn.disabled = true;
        }

        if (state.isLoading) {
            this.DOM.loadingState.classList.remove('hidden');
            this.DOM.articlesGrid.classList.add('hidden');
            this.DOM.featuredSection.classList.add('hidden');
            this.DOM.errorState.classList.add('hidden');
            this.DOM.emptyState.classList.add('hidden');
            return;
        }

        this.DOM.loadingState.classList.add('hidden');

        if (state.error) {
            this.DOM.errorState.classList.remove('hidden');
            this.DOM.errorMessage.textContent = state.error;
            return;
        }

        // Topics of every article, once per load: counts and the post pills read it
        this.topicsByLink = new Map(state.allArticles.map(a => [a.link, topicsOf(a)]));

        this.renderBriefing();
        this.renderFilters();
        this.renderArticles();
    }

    // Company or topic picked from anywhere (filter tray, a post, the briefing, a rail).
    // onFilterChange lets main.js refresh Reels when the tray is used over it.
    update() {
        this.renderFilters();
        this.renderArticles();
        this.onFilterChange?.();
    }

    // From a post or the briefing: that blog alone, like opening its profile (again: back to all)
    showCompany(companyId) {
        const alone = state.selectedCompanies.length === 1 && state.selectedCompanies[0] === companyId;
        state.selectedCompanies = alone ? [] : [companyId];
        this.update();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    showTopic(topicId) {
        state.activeTopic = state.activeTopic === topicId ? null : topicId;
        this.renderArticles();
    }

    renderFilters() {
        const container = this.DOM.filterContainer;
        // Re-rendering empties the list, which would snap its scroll back to the top
        const scrollTop = container.scrollTop;
        container.innerHTML = '';

        const picked = state.selectedCompanies.map(id => state.companies.find(c => c.id === id)).filter(Boolean);
        Theme.apply(picked[0]?.color, document.documentElement, picked.slice(1).map(c => c.color));

        const row = ({ label, logo = '', active, onClick, title }) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `filter-row ${active ? 'is-active' : ''}`;
            btn.setAttribute('aria-pressed', String(active));
            if (title) btn.title = title;
            btn.innerHTML = `${logo}<span class="filter-row-name">${escapeHtml(label)}</span>
                <i class="fas fa-check filter-row-check" aria-hidden="true"></i>`;
            btn.addEventListener('click', onClick);
            container.appendChild(btn);
        };

        // Back to every blog
        row({
            label: 'All blogs',
            logo: '<span class="filter-row-logo filter-row-all" aria-hidden="true"><i class="fas fa-layer-group"></i></span>',
            active: !picked.length,
            title: 'Show every blog',
            onClick: () => {
                if (!state.selectedCompanies.length) return;
                state.selectedCompanies = [];
                this.update();
            }
        });

        // Each tap adds or removes one blog. The grayscale filter sits on the <img> alone, with the
        // white-logo invert in the same filter: iOS Safari clips an image whose filter is nested
        // inside another element's filter.
        state.companies.forEach(company => row({
            label: company.name,
            logo: `<img src="static/${company.logo}" alt="" class="filter-row-logo ${company.whiteLogo ? 'logo-white' : ''}">`,
            active: state.selectedCompanies.includes(company.id),
            onClick: () => {
                state.toggleCompany(company.id);
                this.update();
            }
        }));

        container.scrollTop = scrollTop;

        // The nav's filter button shows how many blogs are picked, since the tray is usually closed
        const count = document.querySelector('#filterBtn [data-filter-count]');
        if (count) count.textContent = picked.length ? String(picked.length) : '';
    }

    // Today's briefing: greeting, date and what's new in the last day in one line, and who posted it
    renderBriefing() {
        const now = Date.now();
        const recent = state.allArticles.filter(a => a.timestamp && now - a.timestamp < DAY_MS);
        const posters = [...new Set(recent.map(a => a.companyId))]
            .map(id => state.companies.find(c => c.id === id))
            .filter(Boolean);

        const hour = new Date().getHours();
        const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
        const date = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const news = recent.length
            ? `${plural(recent.length, 'new post')} from ${plural(posters.length, 'blog')}`
            : 'Nothing new since yesterday';

        this.DOM.briefing.classList.remove('hidden');
        // Phones drop the date (.briefing-when) so the line still fits without wrapping
        this.DOM.briefingLine.innerHTML = `<span class="briefing-greeting">${greeting}</span>`
            + `<span class="briefing-when"><span class="briefing-sep" aria-hidden="true"> · </span>${escapeHtml(date)}</span>`
            + `<span class="briefing-sep" aria-hidden="true"> · </span>${escapeHtml(news)}`;

        this.DOM.briefingFaces.innerHTML = '';
        posters.slice(0, MAX_FACES).forEach(company => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'briefing-face';
            btn.title = `${company.name}: ${plural(recent.filter(a => a.companyId === company.id).length, 'post')} today`;
            btn.setAttribute('aria-label', `Show ${company.name}`);
            btn.innerHTML = logoImg(company, company.name, 'briefing-face-img');
            btn.addEventListener('click', () => this.showCompany(company.id));
            this.DOM.briefingFaces.appendChild(btn);
        });
        if (posters.length > MAX_FACES) {
            this.DOM.briefingFaces.insertAdjacentHTML('beforeend', `<span class="briefing-more">+${posters.length - MAX_FACES}</span>`);
        }
    }

    renderArticles() {
        this.gridBatches?.stop();
        this.DOM.articlesGrid.innerHTML = '';

        const filteredArticles = state.filteredArticles;
        this.DOM.reelsBtn.disabled = filteredArticles.length === 0;

        this.renderTabs();
        this.renderTopics();
        this.renderScope();
        this.renderRails();
        this.renderFeatured();

        if (filteredArticles.length === 0) {
            this.DOM.articlesGrid.classList.add('hidden');
            this.renderEmpty();
            return;
        }

        const gridItems = state.gridItems;
        this.DOM.emptyState.classList.add('hidden');
        this.DOM.articlesGrid.classList.toggle('hidden', gridItems.length === 0);

        this.gridBatches = renderInBatches(this.DOM.articlesGrid, gridItems, article => this.createGridCard(article));
    }

    renderTabs() {
        for (const btn of this.DOM.feedTabs.querySelectorAll('[data-tab]')) {
            const selected = btn.dataset.tab === state.tab;
            btn.classList.toggle('is-active', selected);
            btn.setAttribute('aria-selected', String(selected));
        }
        const saved = state.library?.saved.length || 0;
        this.DOM.feedTabs.querySelector('[data-tab-count]').textContent = saved ? saved : '';
    }

    // Left column (wide screens) and chips (the rest): the same topics, with how many posts each
    renderTopics() {
        const counts = new Map(TOPICS.map(t => [t.id, 0]));
        for (const ids of this.topicsByLink?.values() || []) ids.forEach(id => counts.set(id, counts.get(id) + 1));

        const items = [{ id: null, label: 'Everything', short: 'Everything', count: state.allArticles.length },
            ...TOPICS.map(t => ({ ...t, count: counts.get(t.id) }))];

        const build = (container, compact) => {
            container.innerHTML = '';
            items.forEach(topic => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = compact ? 'topic-chip' : 'topic-item';
                btn.classList.toggle('is-active', state.activeTopic === topic.id);
                btn.setAttribute('aria-pressed', String(state.activeTopic === topic.id));
                btn.innerHTML = compact
                    ? escapeHtml(topic.short)
                    : `<span>${escapeHtml(topic.label)}</span><span class="topic-count">${topic.count}</span>`;
                btn.addEventListener('click', () => {
                    state.activeTopic = topic.id;
                    this.renderArticles();
                });
                container.appendChild(btn);
            });
        };
        build(this.DOM.topicList, false);
        build(this.DOM.topicChips, true);
    }

    // One blog picked reads like its profile (logo, name, post count, Follow); several, as removable chips
    renderScope() {
        const scope = this.DOM.feedScope;
        scope.innerHTML = '';
        const picked = state.selectedCompanies.map(id => state.companies.find(c => c.id === id)).filter(Boolean);
        const company = picked.length === 1 ? picked[0] : null;
        const topic = TOPICS.find(t => t.id === state.activeTopic);
        scope.classList.toggle('hidden', !picked.length && !topic);

        if (picked.length > 1) {
            const row = document.createElement('div');
            row.className = 'scope-blogs';
            picked.forEach(c => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'scope-chip';
                chip.setAttribute('aria-label', `Remove ${c.name}`);
                chip.title = `Remove ${c.name}`;
                chip.innerHTML = `${logoImg(c, c.name, 'scope-chip-logo')}<span>${escapeHtml(c.name)}</span><i class="fas fa-xmark" aria-hidden="true"></i>`;
                chip.addEventListener('click', () => {
                    state.toggleCompany(c.id);
                    this.update();
                });
                row.appendChild(chip);
            });
            const clear = document.createElement('button');
            clear.type = 'button';
            clear.className = 'scope-clear-all';
            clear.textContent = 'Clear';
            clear.addEventListener('click', () => {
                state.selectedCompanies = [];
                this.update();
            });
            row.appendChild(clear);
            scope.appendChild(row);
        }

        if (company) {
            const count = state.allArticles.filter(a => a.companyId === company.id).length;
            const profile = document.createElement('div');
            profile.className = 'scope-profile';
            profile.innerHTML = `
                ${logoImg(company, company.name, 'scope-logo')}
                <div class="min-w-0 flex-1">
                    <p class="scope-name">${escapeHtml(company.name)}</p>
                    <p class="scope-meta">${plural(count, 'post')} in the feed</p>
                </div>
            `;
            profile.append(this.followButton(company), this.clearButton(`Stop showing only ${company.name}`, () => this.showCompany(company.id)));
            scope.appendChild(profile);
        }

        if (topic) {
            const row = document.createElement('div');
            row.className = 'scope-topic';
            row.innerHTML = `<span>Studying <strong>${escapeHtml(topic.label)}</strong></span>`;
            row.append(this.clearButton(`Show every topic`, () => this.showTopic(topic.id)));
            scope.appendChild(row);
        }
    }

    clearButton(label, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'scope-clear';
        btn.setAttribute('aria-label', label);
        btn.title = label;
        btn.innerHTML = '<i class="fas fa-xmark" aria-hidden="true"></i>';
        btn.addEventListener('click', onClick);
        return btn;
    }

    followButton(company) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const paint = () => {
            const following = state.library.isFollowing(company.id);
            btn.className = `follow-btn ${following ? 'is-following' : ''}`;
            btn.textContent = following ? 'Following' : 'Follow';
            btn.setAttribute('aria-pressed', String(following));
            btn.setAttribute('aria-label', `${following ? 'Unfollow' : 'Follow'} ${company.name}`);
        };
        paint();
        btn.addEventListener('click', (event) => {
            event.stopPropagation();
            const following = state.library.toggleFollow(company.id);
            this.showToast(following ? `Following ${company.name}` : `Unfollowed ${company.name}`);
            // The Following tab and the counts change with it
            this.renderArticles();
        });
        return btn;
    }

    // Right column: the reader's week, and the blogs that posted most in the last 7 days
    renderRails() {
        const library = state.library;
        const read = library.readThisWeek();
        const lines = [
            read ? `${plural(read, 'post')} read this week.` : 'Posts you open are counted here.',
            `${plural(library.saved.length, 'post')} saved for later.`,
            `Following ${plural(library.following.length, 'blog')}.`
        ];
        this.DOM.weekSummary.innerHTML = lines.map(l => `<span class="block">${escapeHtml(l)}</span>`).join('');

        const now = Date.now();
        const weekly = new Map();
        state.allArticles.forEach(a => {
            if (a.timestamp && now - a.timestamp < 7 * DAY_MS) weekly.set(a.companyId, (weekly.get(a.companyId) || 0) + 1);
        });
        const active = [...weekly.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_BLOGS);

        this.DOM.blogList.innerHTML = '';
        active.forEach(([id, count]) => {
            const company = state.companies.find(c => c.id === id);
            if (!company) return;
            const li = document.createElement('li');
            li.className = 'blog-row';
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'blog-open';
            open.innerHTML = `
                ${logoImg(company, company.name, 'blog-logo')}
                <span class="min-w-0">
                    <span class="blog-name">${escapeHtml(company.name)}</span>
                    <span class="blog-meta">${plural(count, 'post')} this week</span>
                </span>
            `;
            open.addEventListener('click', () => this.showCompany(company.id));
            li.append(open, this.followButton(company));
            this.DOM.blogList.appendChild(li);
        });
    }

    // An empty feed says what to do next, per tab
    renderEmpty() {
        const empty = this.DOM.emptyState;
        empty.classList.remove('hidden');
        empty.innerHTML = '';
        const narrowed = state.selectedCompanies.length || state.activeTopic;

        if (state.tab === 'following' && state.library.following.length === 0) {
            empty.innerHTML = `
                <p class="feed-empty-title">Follow a few blogs to build this feed.</p>
                <p class="feed-empty-text">Posts from the blogs you follow show up here, newest first.</p>
            `;
            const list = document.createElement('div');
            list.className = 'follow-grid';
            state.companies.forEach(company => {
                const chip = document.createElement('div');
                chip.className = 'follow-chip';
                chip.innerHTML = `${logoImg(company, company.name, 'follow-chip-logo')}<span class="truncate">${escapeHtml(company.name)}</span>`;
                chip.append(this.followButton(company));
                list.appendChild(chip);
            });
            empty.appendChild(list);
            return;
        }

        if (state.tab === 'saved' && !narrowed) {
            empty.innerHTML = `
                <p class="feed-empty-title">Your reading list is empty.</p>
                <p class="feed-empty-text">Save a post with <i class="far fa-bookmark" aria-hidden="true"></i> to read it later. Saved posts stay here after they leave the feed.</p>
            `;
            return;
        }

        empty.innerHTML = `
            <p class="feed-empty-title">No posts match.</p>
            <p class="feed-empty-text">Try another topic or blog.</p>
        `;
    }

    // One feed item: an article as a post, or a sponsor slot (renderArticles adds them a batch at a time)
    createGridCard(article) {
        if (article.isSponsored) return createSponsorGridCard(article.sponsor);

        const company = state.companies.find(c => c.id === article.companyId);
        const library = state.library;

        const card = document.createElement('article');
        card.className = 'post article-card';
        card.classList.toggle('is-read', library.isRead(article.link));
        card.onclick = (event) => {
            if (event.target.closest('button')) return;
            library.markRead(article.link);
            card.classList.add('is-read');
            this.renderRails();
            return this.viewer.open(article, event, card) || window.open(article.link, '_blank');
        };
        flyOutOnPress(card, article);

        const topics = (this.topicsByLink?.get(article.link) || topicsOf(article))
            .map(id => TOPICS.find(t => t.id === id));
        const excerpt = article.excerpt
            ? `<p class="post-excerpt">${escapeHtml(article.excerpt)}</p>`
            : '';

        card.innerHTML = `
            <button type="button" class="post-avatar" data-company aria-label="Show ${escapeHtml(article.companyName)}">
                ${logoImg(company, article.companyName, 'post-avatar-img')}
            </button>
            <div class="post-main">
                <div class="post-head">
                    <button type="button" class="post-author" data-company>${escapeHtml(article.companyName)}</button>
                    <time class="post-time" datetime="${new Date(article.timestamp || 0).toISOString()}" title="${formatDate(article.pubDate)}">${timeAgo(article.timestamp) || formatDate(article.pubDate)}</time>
                    ${article.isNew ? '<span class="new-tag">New</span>' : ''}
                    <span class="post-read" aria-label="Read"><i class="fas fa-check" aria-hidden="true"></i> Read</span>
                </div>
                <h2 class="article-title post-title">${escapeHtml(article.title)}</h2>
                ${excerpt}
                <div data-media></div>
                <div class="post-foot">
                    <div class="post-topics">
                        ${topics.map(t => `<button type="button" class="post-topic" data-topic="${t.id}">${escapeHtml(t.short)}</button>`).join('')}
                    </div>
                    <div class="post-actions">
                        <button type="button" class="post-action" data-action="save"></button>
                        <button type="button" class="post-action" data-action="share" aria-label="Share" title="Share">
                            <i class="fas fa-arrow-up-from-bracket" aria-hidden="true"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;

        if (article.image) {
            card.querySelector('[data-media]').replaceWith(
                createArticleMedia(article, company, { className: 'post-media aspect-video rounded-lg' }), cardCorner(article));
        } else {
            card.querySelector('[data-media]').remove();
        }

        card.querySelectorAll('[data-company]').forEach(el => el.addEventListener('click', () => this.showCompany(article.companyId)));
        card.querySelectorAll('[data-topic]').forEach(el => el.addEventListener('click', () => this.showTopic(el.dataset.topic)));

        const save = card.querySelector('[data-action="save"]');
        const paintSave = () => {
            const saved = library.isSaved(article.link);
            save.classList.toggle('is-on', saved);
            save.setAttribute('aria-pressed', String(saved));
            save.setAttribute('aria-label', saved ? 'Remove from saved' : 'Save for later');
            save.title = saved ? 'Saved' : 'Save for later';
            save.innerHTML = `<i class="${saved ? 'fas' : 'far'} fa-bookmark" aria-hidden="true"></i>`;
        };
        paintSave();
        save.addEventListener('click', () => {
            const saved = library.toggleSave(article);
            paintSave();
            this.showToast(saved ? 'Saved for later' : 'Removed from saved');
            this.renderTabs();
            this.renderRails();
        });
        card.querySelector('[data-action="share"]').addEventListener('click', () => this.share(article));

        return card;
    }

    // Shares our Reels link to the post (ShareLink.js), like the Reels Share button
    async share(article) {
        const url = buildReelUrl(article.link).href;
        if (navigator.share) {
            try {
                await navigator.share({ title: article.title, url });
                return;
            } catch (error) {
                if (error.name === 'AbortError') return;
            }
        }
        try {
            await navigator.clipboard.writeText(url);
            this.showToast('Link copied');
        } catch {
            this.showToast('Could not copy the link');
        }
    }

    showToast(message) {
        clearTimeout(this.toastTimer);
        this.DOM.toast.textContent = message;
        this.DOM.toast.classList.add('is-visible');
        this.toastTimer = setTimeout(() => this.DOM.toast.classList.remove('is-visible'), TOAST_MS);
    }

    // Top stories above the feed: the first card is the large one (see .featured-grid)
    renderFeatured() {
        const featured = state.featuredArticles;
        this.DOM.featuredGrid.innerHTML = '';
        this.DOM.featuredSection.classList.toggle('hidden', featured.length === 0);

        featured.forEach((article, index) => {
            const company = state.companies.find(c => c.id === article.companyId);
            const isMain = index === 0;

            const card = document.createElement('a');
            card.href = article.link;
            card.target = '_blank';
            card.rel = 'noopener';
            card.className = `featured-card article-card ${isMain ? 'featured-card-main' : ''}`;
            // A real link (Ctrl/Cmd-click, crawlers); a plain click on an embeddable post opens the viewer.
            card.addEventListener('click', (event) => {
                state.library.markRead(article.link);
                this.viewer.open(article, event, card);
            });
            flyOutOnPress(card, article);

            const body = document.createElement('div');
            body.className = 'featured-body';
            body.innerHTML = `
                <div class="mb-2 text-xs">
                    <span class="font-semibold text-gray-100">${escapeHtml(article.companyName)}</span>
                    <span class="text-gray-300 ml-1">${timeAgo(article.timestamp) || formatDate(article.pubDate)}</span>
                </div>
                <h3 class="${isMain ? 'text-2xl md:text-3xl' : 'text-base'} font-bold text-white leading-tight">
                    ${escapeHtml(article.title)}
                </h3>
                ${isMain && article.excerpt
                    ? `<p class="hidden md:block text-gray-300 text-sm mt-3 line-clamp-2">${escapeHtml(article.excerpt)}</p>`
                    : ''}
            `;

            // Feed images load lazily; these are at the top of the page, so fetch them right away
            card.append(createArticleMedia(article, company, { className: 'featured-media', eager: true }), body, cardCorner(article));
            this.DOM.featuredGrid.appendChild(card);
        });
    }
}
