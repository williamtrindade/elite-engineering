import { clipFromRect, FULL_CLIP, opensInside, prefersReducedMotion, whenLoaded } from './cardMotion.js';

// Opens a post inside the site, in an iframe over the page, for blogs that allow it
// (Feed.embeddable). Most blogs forbid being framed, so their posts still open in a new tab.
// From the grid it grows out of the clicked card and shrinks back into it; from Reels the reel
// holds the screen while the post loads and the post fades in over it (openOverReel).
export class ArticleViewer {
    DOM = {
        overlay: document.getElementById('viewerOverlay'),
        topbar: document.getElementById('viewerTopbar'),
        company: document.getElementById('viewerCompany'),
        title: document.getElementById('viewerTitle'),
        original: document.getElementById('viewerOriginal'),
        closeBtn: document.getElementById('viewerCloseBtn'),
        loading: document.getElementById('viewerLoading'),
        frame: document.getElementById('viewerFrame')
    };

    lastFocused = null;
    // The clicked grid card, to grow from and shrink back into
    card = null;
    // The reel it opened over, whose text steps aside while the post shows
    reel = null;
    // Every running animation, so a reopen or close can stop them all
    animations = [];
    opened = false;
    // Tells a late reveal (the post loading after a close or another open) to do nothing
    openId = 0;

    constructor() {
        this.DOM.closeBtn.addEventListener('click', () => this.close());
        this.DOM.frame.addEventListener('load', () => this.DOM.loading.classList.add('hidden'));
        this.onKeyDown = this.onKeyDown.bind(this);
    }

    // Not the hidden class: while it shrinks the overlay still shows, but it's already closed
    get isOpen() {
        return this.opened;
    }

    /**
     * Opens embeddable articles here and returns true; anything else is left to the caller.
     * Ctrl/Cmd/Shift-clicks also return false, so they keep opening a new tab.
     */
    open(article, event = null, card = null) {
        if (!opensInside(article, event)) return false;
        event?.preventDefault();

        this.show(article, { card });
        this.DOM.loading.classList.remove('hidden');
        // Some posts never fire load (a tracker that hangs) though they show: stop the spinner anyway
        const id = this.openId;
        whenLoaded(this.DOM.frame, 3000).then(() => {
            if (id === this.openId) this.DOM.loading.classList.add('hidden');
        });

        // clip-path, not scale: a scaled iframe would show the post stretched
        this.animate(this.DOM.overlay, this.canMorph()
            ? [{ clipPath: this.cardClip() }, { clipPath: FULL_CLIP }]
            : [{ opacity: 0 }, { opacity: 1 }],
        { duration: this.canMorph() ? 350 : 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        return true;
    }

    /**
     * Opens over Reels: the reel stays on screen while the post loads (its text lifts away and
     * the top bar slides in), then the post fades in over it, so it reads as the same screen.
     */
    openOverReel(article, event, reelCard) {
        if (!opensInside(article, event)) return false;
        event?.preventDefault();

        this.show(article, { reel: reelCard });
        this.DOM.loading.classList.add('hidden');
        this.DOM.overlay.classList.add('viewer-over-reels', 'is-loading');

        const reduced = prefersReducedMotion();
        const ease = 'cubic-bezier(0.2, 0, 0, 1)';
        // translate, not transform: .reels-nav centers itself with a transform this would replace
        for (const part of this.reelParts()) {
            this.animate(part, reduced
                ? [{ opacity: 1 }, { opacity: 0 }]
                : [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -24px' }],
            { duration: 250, easing: ease, fill: 'forwards' });
        }
        // Keyboard too: Tab mustn't reach Reels' buttons (✕, ↑↓) under the viewer
        this.reelsOverlay()?.setAttribute('inert', '');
        this.animate(this.DOM.topbar, reduced
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [{ transform: 'translateY(-100%)' }, { transform: 'none' }],
        { duration: 300, easing: ease });

        const id = this.openId;
        whenLoaded(this.DOM.frame, 3000).then(() => {
            if (id !== this.openId || !this.opened) return;
            this.DOM.overlay.classList.remove('is-loading');
            this.animate(this.DOM.frame, reduced
                ? [{ opacity: 0 }, { opacity: 1 }]
                : [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
            { duration: 300, easing: ease });
        });
        return true;
    }

    close() {
        if (!this.isOpen) return;

        this.opened = false;
        this.openId++;
        document.removeEventListener('keydown', this.onKeyDown);

        let last;
        if (this.reel) {
            // The post and top bar leave, and the reel's text comes back where it was.
            // Replacing the running animations in the same frame doesn't flash the text.
            // From the post's current opacity: still loading it's 0 (CSS), and starting at 1 would flash it
            const frameOpacity = getComputedStyle(this.DOM.frame).opacity;
            this.stopAnimations();
            this.reelsOverlay()?.removeAttribute('inert');
            const reduced = prefersReducedMotion();
            const ease = 'cubic-bezier(0.4, 0, 1, 1)';
            this.animate(this.DOM.frame, [{ opacity: frameOpacity }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
            for (const part of this.reelParts()) {
                this.animate(part, reduced
                    ? [{ opacity: 0 }, { opacity: 1 }]
                    : [{ opacity: 0, translate: '0 -24px' }, { opacity: 1, translate: '0 0' }],
                { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
            }
            last = this.animate(this.DOM.topbar, reduced
                ? [{ opacity: 1 }, { opacity: 0 }]
                : [{ transform: 'none' }, { transform: 'translateY(-100%)' }],
            { duration: 200, easing: ease, fill: 'forwards' });
        } else {
            this.stopAnimations();
            // Back into the card; a fade when it's gone (the grid re-rendered) or motion is reduced
            last = this.animate(this.DOM.overlay, this.canMorph()
                ? [{ clipPath: FULL_CLIP }, { clipPath: this.cardClip() }]
                : [{ opacity: 1 }, { opacity: 0 }],
            { duration: this.canMorph() ? 280 : 150, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
        }

        last.finished.then(() => {
            this.stopAnimations();
            this.DOM.overlay.classList.add('hidden');
            this.DOM.overlay.classList.remove('viewer-over-reels', 'is-loading');
            document.body.classList.remove('viewer-open');
            // Unload the post, so a video or audio in it stops playing
            this.DOM.frame.src = 'about:blank';
        }, () => {}); // Cancelled: the viewer reopened before it finished closing
        this.lastFocused?.focus();
    }

    // What open and openOverReel share: the post, the state and the listeners
    show(article, { card = null, reel = null }) {
        this.stopAnimations();
        this.reelsOverlay()?.removeAttribute('inert');
        this.openId++;
        this.opened = true;
        this.card = card;
        this.reel = reel;
        this.lastFocused = document.activeElement;

        this.DOM.company.textContent = article.companyName;
        this.DOM.title.textContent = article.title;
        this.DOM.original.href = article.link;
        this.DOM.frame.src = article.link;

        this.DOM.overlay.classList.remove('hidden', 'viewer-over-reels', 'is-loading');
        document.body.classList.add('viewer-open');
        document.addEventListener('keydown', this.onKeyDown);
        this.DOM.closeBtn.focus();
    }

    animate(el, keyframes, options) {
        const animation = el.animate(keyframes, options);
        this.animations.push(animation);
        return animation;
    }

    stopAnimations() {
        this.animations.forEach(animation => animation.cancel());
        this.animations = [];
    }

    reelsOverlay() {
        return this.reel?.closest('.reels-overlay');
    }

    // What steps aside on the reel: its text, its actions and Reels' ↑↓ buttons, which the viewer covers
    reelParts() {
        if (!this.reel) return [];
        const nav = this.reelsOverlay()?.querySelector('.reels-nav');
        return [...this.reel.querySelectorAll('.reels-info, .reels-actions'), ...(nav ? [nav] : [])];
    }

    canMorph() {
        return Boolean(this.card?.isConnected) && !prefersReducedMotion();
    }

    cardClip() {
        return clipFromRect(this.card.getBoundingClientRect(), { width: innerWidth, height: innerHeight });
    }

    onKeyDown(e) {
        if (e.key === 'Escape') this.close();
    }
}
