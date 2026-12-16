# Reels to Viewer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Read full article" on an embeddable reel opens `ArticleViewer` over Reels, revealed only once the post loads, and closing returns to the same reel.

**Architecture:** One `ArticleViewer` shared by `UI` and `ReelsUI` (wired in `main.js`). The viewer gets a second entry, `openOverReel(article, event, reelCard)`, with a "reveal" mode: transparent overlay, top bar slides in, iframe fades in on load or after 3 s. A small pure helper, `whenLoaded`, races the iframe's `load` against the timeout and is unit-tested.

**Tech Stack:** Plain ES modules, Web Animations API, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-15-reels-to-viewer-design.md`

## Global Constraints

- Don't commit, branch or push; changes stay in the working tree.
- Reveal waits at most 3000 ms for the iframe's `load`.
- Reduced motion: fades only. Both themes. No nested CSS `filter`.
- Reels' "Open" action and non-embeddable reels keep opening a new tab.

## Review Focus

- Esc with the viewer over Reels closes only the viewer; arrows don't change the reel behind. (Task 2)
- Closing before the post loaded: no late fade-in afterwards (the pending reveal is dropped). (Task 2)
- A reel swiped away is impossible while the viewer covers it, but Reels closed by its own ✕ is not reachable either; nothing else closes Reels under an open viewer. (Task 2, browser check)
- Ctrl/Cmd-click on "Read full article" keeps the new tab. (Task 2: reuse `opensInside`)
- Grid open/close motion unchanged. (Task 3 browser check)

---

### Task 1: `whenLoaded` helper

**Files:**
- Modify: `web/src/ui/cardMotion.js`
- Test: `test/web/cardMotion.test.js`

**Interfaces:**
- Produces: `whenLoaded(target: EventTarget, timeoutMs: number): Promise<'load' | 'timeout'>` — resolves on the first `load` event or after `timeoutMs`, whichever comes first; removes its listener and clears its timer either way.

- [ ] **Step 1: Write the failing tests**

```js
test('whenLoaded resolves on load, before the timeout', async () => {
    const target = new EventTarget();
    const result = whenLoaded(target, 1000);
    target.dispatchEvent(new Event('load'));
    assert.equal(await result, 'load');
});

test('whenLoaded gives up after the timeout, so a slow post still shows', async () => {
    assert.equal(await whenLoaded(new EventTarget(), 10), 'timeout');
});
```

- [ ] **Step 2:** `node --test test/web/cardMotion.test.js` → FAIL (no export `whenLoaded`).
- [ ] **Step 3:** Implement `whenLoaded` in `web/src/ui/cardMotion.js`.
- [ ] **Step 4:** `node --test test/web/cardMotion.test.js` → PASS.

### Task 2: Viewer over Reels

**Files:**
- Modify: `web/src/ui/ArticleViewer.js`, `web/src/ui/ReelsUI.js`, `web/src/main.js`, `web/style.css`, `web/index.html` (progress bar element inside `#viewerOverlay`'s top bar)

**Interfaces:**
- Consumes: `whenLoaded` (Task 1), `opensInside`, `prefersReducedMotion`.
- Produces: `ArticleViewer.openOverReel(article, event, reelCard): boolean` (false when `!opensInside`); `ReelsUI` constructor takes `viewer`.

- [ ] **Step 1:** `main.js`: `const viewer = new ArticleViewer(); const ui = new UI(viewer); const reels = new ReelsUI(viewer);`.
- [ ] **Step 2:** `ReelsUI`: store `viewer`; in `createArticleCard`, the `.reels-read-link` click calls `this.viewer.openOverReel(article, event, card)` (which `preventDefault`s when it opens); `onKeyDown` returns early when `this.viewer.isOpen`.
- [ ] **Step 3:** `ArticleViewer.openOverReel`: shared setup with `open` (title, company, original link, src, listeners, focus); adds `viewer-over-reels` to the overlay (z-index 55, transparent background, iframe at opacity 0, `#viewerLoading` hidden, progress bar shown); animates the top bar `translateY(-100%)→0` and the reel card's `.reels-info, .reels-actions` to `opacity 0, translateY(-24px)` (`fill: 'forwards'`); then `whenLoaded(frame, 3000)` → if still open for this same article, fade the iframe in (`opacity 0→1`, `translateY(16px)→0`, 300 ms) and drop the progress bar. A token (e.g. an incrementing `openId`) makes a late reveal after close or reopen a no-op.
- [ ] **Step 4:** `close()` over Reels: fade the iframe out and slide the top bar up (~200 ms), reverse the reel text animations (cancel them), then hide, remove `viewer-over-reels` and blank the iframe in `finished`. The grid path (`card` morph) is unchanged.
- [ ] **Step 5:** CSS: `.viewer-overlay.viewer-over-reels` rules, the progress bar (indeterminate stripe, accent color, both themes), and `prefers-reduced-motion` keeping only opacity.
- [ ] **Step 6:** `npm test` → all pass.

### Task 3: Readme and browser check

**Files:**
- Modify: `readme.md` ("Reading inside the site": Reels' "Read full article" on embeddable posts opens the viewer over Reels, revealed when the post loads or after 3 s; closing returns to the same reel; "Open" still opens a new tab. Drop "Reels keeps opening the blog in a new tab".)

- [ ] **Step 1:** Update the readme.
- [ ] **Step 2:** `npm run dev`; in the browser at 1366 px and 375 px, both themes: open Reels, swipe to an embeddable reel, tap Read → reel text lifts, top bar slides in, post fades in; Esc → back on the same reel, arrows work again; close before load → no late fade-in; a non-embeddable reel's Read opens a new tab; Ctrl-click Read on an embeddable reel opens a new tab; grid open/close still grows from the card; reduced motion fades.
- [ ] **Step 3:** `npm test` → all pass; stop the server; delete screenshots.
