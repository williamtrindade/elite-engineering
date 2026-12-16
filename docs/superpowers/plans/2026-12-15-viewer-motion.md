# Viewer Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the green dot and "Read here" badges with motion: embeddable posts grow out of their card into `ArticleViewer`, outbound posts fly an ↗ off the card, and desktop hover shows ⤢ / ↗ in the card corner.

**Architecture:** Pure geometry in a new `web/src/ui/cardMotion.js` (tested like `reelsGestures.js`); `ArticleViewer` animates `#viewerOverlay`'s `clip-path` with the Web Animations API from the card's rect; `UI` passes the card element and triggers the fly-out. No core changes besides removing `Company.embeddable`.

**Tech Stack:** Plain ES modules, Tailwind CDN classes, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-15-viewer-motion-design.md`

## Global Constraints

- Don't commit, branch or push (`agents.md`); leave changes in the working tree.
- No build step, no new dependencies.
- New tab opens synchronously inside the click handler, never after an animation.
- Animate `clip-path`, never `transform: scale` on the overlay (the iframe must not stretch).
- `prefers-reduced-motion: reduce`: fade instead of grow, no fly-out.
- Both themes; no CSS `filter` nested inside an element that has one (iOS Safari).
- Grow ~350 ms; card corner radius `1rem` (matches `rounded-2xl`).

## Review Focus

- Card scrolled partly off screen when clicked: the grow starts from its visible rect clamped to the viewport, not from negative insets. (Task 2 test)
- Viewer closed after the grid re-rendered (search/filter while open is impossible, but a cache refresh is not): the card is detached, so close falls back to a fade. (Task 3: `isConnected` check)
- Double click / Esc during the opening animation: the running animation is cancelled before the next one starts, and the overlay ends hidden. (Task 3)
- Ctrl/Cmd/Shift-click on an embeddable post: new tab, with the fly-out, no viewer. (Task 4)
- Featured cards are `<a target=_blank>`: the fly-out must not `preventDefault` them. (Task 4)

---

### Task 1: Remove the confusing markers

**Files:**
- Modify: `web/src/ui/UI.js` (drop `EMBED_HINTS`, `embedBadge`, the filter wrap/dot branch, both badge interpolations; logo `alt`/`title` back to `company.name`; keep the date's `whitespace-nowrap`)
- Modify: `web/style.css` (drop `.company-filter-wrap`, `.embed-dot`, `.embed-badge*` and their light rules)
- Modify: `web/src/core/Company.js` (drop `get embeddable()`)
- Delete: `test/web/company.test.js`
- Modify: `readme.md` (drop the "green Read here badge / green dot" sentence and "marked in green on their cards and logos"; test table back to "embeddable posts")

- [ ] **Step 1:** Make the removals above.
- [ ] **Step 2:** `grep -rn "embed-dot\|embed-badge\|EMBED_\|company-filter-wrap\|Company.embeddable" web test readme.md` → no matches.
- [ ] **Step 3:** `npm test` → all pass.

### Task 2: Card geometry helper

**Files:**
- Create: `web/src/ui/cardMotion.js`
- Test: `test/web/cardMotion.test.js`

**Interfaces:**
- Produces: `clipFromRect(rect: {top, left, width, height}, viewport: {width, height}, radius = 16): string` → `'inset(<top>px <right>px <bottom>px <left>px round <radius>px)'`, each inset clamped to `[0, viewport side]`, rounded to whole pixels.
- Produces: `FULL_CLIP = 'inset(0px 0px 0px 0px round 0px)'`.
- Produces: `prefersReducedMotion(): boolean` (`matchMedia('(prefers-reduced-motion: reduce)').matches`, `false` when `matchMedia` is missing; untested).

- [ ] **Step 1: Write the failing tests**

```js
test('clipFromRect turns a card rect into insets from each viewport edge', () => {
    assert.equal(
        clipFromRect({ top: 100, left: 20, width: 300, height: 200 }, { width: 1000, height: 800 }),
        'inset(100px 680px 500px 20px round 16px)'
    );
});

test('clipFromRect clamps a card scrolled partly off screen to the viewport', () => {
    assert.equal(
        clipFromRect({ top: -50, left: 0, width: 400, height: 300 }, { width: 400, height: 800 }),
        'inset(0px 0px 550px 0px round 16px)'
    );
});

test('FULL_CLIP covers the whole viewport', () => {
    assert.equal(FULL_CLIP, 'inset(0px 0px 0px 0px round 0px)');
});
```

- [ ] **Step 2:** `node --test test/web/cardMotion.test.js` → FAIL (module not found).
- [ ] **Step 3:** Implement `clipFromRect`, `FULL_CLIP`, `prefersReducedMotion` in `web/src/ui/cardMotion.js`.
- [ ] **Step 4:** `node --test test/web/cardMotion.test.js` → PASS.

### Task 3: Viewer grows from and shrinks back to its card

**Files:**
- Modify: `web/src/ui/ArticleViewer.js`

**Interfaces:**
- Consumes: `clipFromRect`, `FULL_CLIP`, `prefersReducedMotion` (Task 2).
- Produces: `open(article, event = null, card = null): boolean` — same return contract as today; `card` is the clicked card element.

- [ ] **Step 1:** In `open`, after showing the overlay: keep `this.card = card`; cancel `this.animation` if running; if `card` and not reduced motion, `this.animation = overlay.animate([{ clipPath: clipFromRect(card.getBoundingClientRect(), viewport) }, { clipPath: FULL_CLIP }], { duration: 350, easing: 'cubic-bezier(0.2, 0, 0, 1)' })`; otherwise animate `opacity` 0→1 over 200 ms.
- [ ] **Step 2:** In `close`: cancel a running animation; if `this.card?.isConnected` and not reduced motion, animate `FULL_CLIP` → card rect (~280 ms, `cubic-bezier(0.4, 0, 1, 1)`), else opacity 1→0 (150 ms); hide the overlay, blank the iframe and restore focus in the animation's `finished` handler (catch the `AbortError` from a cancel). `isOpen` must turn false immediately, so track it with a field instead of the `hidden` class.
- [ ] **Step 3:** `npm test` → all pass (the architecture test covers imports).

### Task 4: Fly-out for outbound posts and the hover hint

**Files:**
- Modify: `web/src/ui/UI.js` (grid `card.onclick` and Featured click listener)
- Modify: `web/style.css`

**Interfaces:**
- Consumes: `ArticleViewer.open(article, event, card)` (Task 3), `prefersReducedMotion` (Task 2).
- Produces: `flyOut(card: HTMLElement): void` in `web/src/ui/cardMotion.js` — appends a `<span class="card-fly" aria-hidden="true">↗</span>` (Font Awesome `fa-arrow-up-right-from-square` is fine) to `card`, animates it from the top-right corner up and out (translate `0,0` → `24px,-24px`, opacity 1→0, ~450 ms), removes it on finish; no-op under reduced motion.

- [ ] **Step 1:** Grid: `card.onclick = (event) => { if (this.viewer.open(article, event, card)) return; window.open(article.link, '_blank'); flyOut(card); }` — `window.open` first.
- [ ] **Step 2:** Featured: `if (!this.viewer.open(article, event, card)) flyOut(card);` (the `<a>` opens the tab itself).
- [ ] **Step 3:** Hover hint: add `data-opens="here"` or `"blog"` to every grid and Featured card, plus a `<span class="card-corner" aria-hidden="true">` with `fa-up-right-and-down-left-from-center` (here) or `fa-arrow-up-right-from-square` (blog). CSS: `.card-corner` absolutely positioned top-right (cards get `position: relative` if missing), opacity 0, shown at opacity 1 on `.article-card:hover` inside `@media (hover: hover)`; on grid cards, place it over the image with a dark translucent round chip so it reads on any cover; light-theme rule for the grid chip; `.card-fly` styles. No `filter`.
- [ ] **Step 4:** `npm test` → all pass.

### Task 5: Readme and real-browser check

**Files:**
- Modify: `readme.md` ("Reading inside the site": the viewer grows from the card and shrinks back; outbound posts fly an ↗; desktop hover shows ⤢/↗; reduced motion fades; mention `cardMotion.js` in the `ui/` line; add `cardMotion` to the `test/web/` row)

- [ ] **Step 1:** Update the readme as above.
- [ ] **Step 2:** `npm run dev`, open http://localhost:8788 and check in both themes, at 1366 px and 375 px: grow and shrink on a Cloudflare grid card and a Featured card, close via ✕ and Esc, Esc mid-animation, a card half scrolled off screen, outbound fly-out (Netflix), Ctrl-click on an embeddable post, hover corners, and reduced motion (Playwright `emulateMedia({ reducedMotion: 'reduce' })`).
- [ ] **Step 3:** `npm test` → all pass. Stop the dev server and delete any screenshots.
