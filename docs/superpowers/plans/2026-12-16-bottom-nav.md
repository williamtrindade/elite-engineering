# Floating Glass Bottom Nav Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A floating, icons-only glass pill at the bottom of `index.html` and `advertise.html` with Home, Reels, Search, Advertise and Theme, replacing the header buttons and the back-to-top button.

**Architecture:** Static markup in both pages, glass in CSS only (`backdrop-filter`). A small UI module `web/src/ui/BottomNav.js` handles the active item, phone search mode and the `#reels` / `#search` arrival hashes; `web/src/main.js` wires it. `advertise.html` gets a tiny module script for the theme toggle.

**Tech Stack:** Plain ES modules, Tailwind CDN classes, Font Awesome 6, `node:test` + `linkedom` for tests. No build step.

**Spec:** `docs/superpowers/specs/2026-12-16-bottom-nav-design.md`

## Global Constraints

- **Never commit, branch or push** (agents.md). Each task ends by leaving changes in the working tree.
- `npm test` must stay green after every task.
- Icons only; every nav control has `aria-label` and `title`.
- Item order: Home, Reels, Search, Advertise, Theme.
- Keep existing ids `reelsBtn`, `themeBtn`, `searchInput`, `clearSearchBtn` (UI.js, ColorScheme.js and main.js depend on them).
- Bar sits at `bottom: calc(1rem + env(safe-area-inset-bottom))`, centered, `z-index: 40` (below Reels overlay at 50 and the viewer).
- Hidden under `body.viewer-open` and `body.reels-open`.
- Every new color gets its light version in the `[data-theme="light"]` block at the end of `web/style.css`.
- No CSS `filter` on the nav or its children (iOS Safari clipping); `backdrop-filter` only on the pill itself.
- 4-space indent, single quotes, English comments explaining *why*.

## Review Focus

1. Arriving at `./#reels` while feeds fail or return zero articles: Reels must not open on an empty list; page stays on home, hash removed.
2. Phone search mode then rotating / resizing to desktop width: the bar must not stay stuck in search mode with the header field hidden.
3. Opening Reels or the viewer while phone search is open: search mode closes so the bar doesn't reappear expanded behind the overlay.
4. Home tapped while a company filter is active and the page is scrolled: filter cleared, accent color reset (Theme.apply via renderFilters), search cleared, scrolled to top.
5. Last row of cards / footer hidden behind the floating bar on short phones: page needs bottom padding equal to bar height + gap + safe area.

---

### Task 1: `BottomNav.js` logic

**Files:**
- Create: `web/src/ui/BottomNav.js`
- Test: `test/web/bottomNav.test.js`

**Interfaces:**
- Produces:
  - `parseNavHash(hash: string) -> 'reels' | 'search' | null` — `'#reels'` → `'reels'`, `'#search'` → `'search'`, anything else → `null`.
  - `setActiveItem(nav: Element, item: 'home' | 'search' | 'advertise' | null)` — sets `aria-current="page"` and class `is-active` on the child with `data-nav-item="<item>"`, removes both from the others.
  - `initBottomNav(nav: Element, { searchBar: Element, searchInput: HTMLInputElement, closeSearchBtn: Element, onHome: () => void, isDesktop: MediaQueryList, page: 'home' | 'advertise' })` — returns `{ closeSearch(): void }`.
    - Initial active item: `page`.
    - Click on `[data-nav-item="home"]` (a `<button>` on the home page): calls `onHome()`, scrolls to top (smooth unless `prefers-reduced-motion`).
    - Click on `[data-nav-item="search"]` (a `<button>` on the home page): if `isDesktop.matches` → scroll to top and `searchInput.focus({ preventScroll: true })`; else open search mode: `document.body.classList.add('nav-searching')`, `setActiveItem(nav, 'search')`, focus input.
    - `closeSearch()`: remove `nav-searching`, `setActiveItem(nav, page)`. Called by `closeSearchBtn` click, `Escape` keydown on `searchInput`, and `isDesktop` `change` to matching (Review Focus 2).

- [ ] **Step 1: Write failing tests** in `test/web/bottomNav.test.js` (use `linkedom`'s `parseHTML` for a document with a `<nav>` holding five `[data-nav-item]` children, plus fakes for `isDesktop` like `colorScheme.test.js` does for `media`):
  - `parseNavHash` maps `'#reels'`, `'#search'`, `''`, `'#other'`, `'#Reels'` → `'reels'`, `'search'`, `null`, `null`, `null`.
  - `setActiveItem(nav, 'search')` leaves exactly one child with `aria-current="page"` and `is-active`, the search one; `setActiveItem(nav, null)` leaves none.
  - `initBottomNav` with `page: 'home'` marks home active.
  - Search click with `isDesktop.matches = false` adds `nav-searching` to body and makes search active; `closeSearch()` removes it and home is active again.
  - Search click with `isDesktop.matches = true` does not add `nav-searching`.
  - Firing the `isDesktop` change listener with `{ matches: true }` while searching removes `nav-searching`.
  - Home click calls `onHome` once.
  (Stub `window.scrollTo` and `window.matchMedia` on the linkedom window.)

- [ ] **Step 2: Run** `node --test test/web/bottomNav.test.js` — expected FAIL (module not found).

- [ ] **Step 3: Implement** the three exports in `web/src/ui/BottomNav.js` with a header comment in the style of `BackToTop.js`. Query items with `nav.querySelector('[data-nav-item="…"]')`; on the advertise page home/search are `<a>` links, so attach click handlers only when the element is a `BUTTON`.

- [ ] **Step 4: Run** `npm test` — expected all PASS.

- [ ] **Step 5:** Leave changes in the working tree (owner commits).

### Task 2: Home page markup, styles and wiring

**Files:**
- Modify: `web/index.html` (header 65–96, back-to-top 167–170, add nav before the viewer overlay)
- Modify: `web/style.css` (replace `.back-to-top` rules at 515–517, 677–715, 807, 841–846 with `.bottom-nav` rules; light versions in the light block)
- Modify: `web/src/main.js`
- Delete: `web/src/ui/BackToTop.js`
- Test: `test/web/bottomNav.test.js` (markup tests appended), `test/web/seo.test.js` unaffected

**Interfaces:**
- Consumes: Task 1 exports.
- Produces: markup contract used by Task 3 — `<nav id="bottomNav" class="bottom-nav glass" aria-label="Main">` with five children carrying `data-nav-item` = `home`, `reels`, `search`, `advertise`, `theme`, each an icon-only control of class `bottom-nav-item`; `#searchBar` (the existing search wrapper, given this id) and `#closeSearchBtn` inside it.

- [ ] **Step 1: Write failing markup tests** (appended to `test/web/bottomNav.test.js`, parsing `web/index.html` with `DOMParser` like `seo.test.js`):
  - `#bottomNav` exists; its `[data-nav-item]` children in order are `home, reels, search, advertise, theme`.
  - Each has a non-empty `aria-label` and `title`, and no visible text (`textContent.trim() === ''`).
  - `#reelsBtn` and `#themeBtn` are inside `#bottomNav`; `[data-nav-item="advertise"]` is an `<a href="advertise">`.
  - `#backToTopBtn` no longer exists; `header` contains no `#reelsBtn` or `#themeBtn`.
  - `#searchBar` contains `#searchInput` and `#closeSearchBtn`.

- [ ] **Step 2: Run** `node --test test/web/bottomNav.test.js` — expected the markup tests FAIL.

- [ ] **Step 3: Edit `web/index.html`:**
  - Header keeps the title block and the search wrapper (add `id="searchBar"`, and `hidden md:flex` so phones hide it outside search mode). Add `<button id="closeSearchBtn" type="button" class="md:hidden …" aria-label="Close search" title="Close search"><i class="fas fa-chevron-down" aria-hidden="true"></i></button>` at the end of it (a chevron, so it reads differently from the existing ✕ that clears the text). Remove the Reels/theme div.
  - Remove the back-to-top button and its comment.
  - Add the nav. Icons: Home `fa-house`, Reels `fa-film` (keeps `id="reelsBtn" disabled`), Search `fa-magnifying-glass`, Advertise `fa-bullhorn` (`<a href="advertise">`), Theme `id="themeBtn"` (icon set by ColorScheme.js). Labels: "Home", "Reels", "Search", "Advertise with us", theme label set by ColorScheme.js.
  - Add bottom padding to the main container so the footer clears the bar (Review Focus 5).

- [ ] **Step 4: Edit `web/style.css`:** remove back-to-top rules; add:
  - `.bottom-nav`: fixed, centered (`left: 50%; transform: translateX(-50%)`), bottom per Global Constraints, `z-index: 40`, `display: flex; gap: 0.25rem; padding: 0.375rem; border-radius: 9999px`, stronger glass than `.glass` (`backdrop-filter: blur(24px) saturate(180%)`, dark translucent fill, 1px light border, inset top highlight `box-shadow: inset 0 1px 0 rgba(255,255,255,0.15), 0 10px 30px rgba(0,0,0,0.35)`).
  - `.bottom-nav-item`: 3rem round tap target, centered icon, `color: #f8fafc`, hover/`focus-visible` like the old back-to-top; `.is-active` gets a lighter pill (`rgba(255,255,255,0.14)`); `:disabled` at 40% opacity.
  - `body.viewer-open .bottom-nav, body.reels-open .bottom-nav, body.nav-searching .bottom-nav { display: none; }`.
  - Below `md`, `body.nav-searching #searchBar`: `display: flex; position: fixed;` left/right 1rem, same bottom as the bar, `z-index: 40`, same glass as the bar, with a short expand transition.
  - `prefers-reduced-motion`: no transitions on these.
  - Light block: white translucent fill, dark icons `#0f172a`, darker active pill `rgba(15,23,42,0.08)`, border `rgba(15,23,42,0.08)`.

- [ ] **Step 5: Edit `web/src/main.js`:**
  - Replace the `initBackToTop` import/call with `initBottomNav(...)` passing `searchBar`, `searchInput`, `closeSearchBtn`, `isDesktop: matchMedia('(min-width: 768px)')`, `page: 'home'`, and `onHome` that clears search exactly as the `clearSearchBtn` handler does, sets `state.activeFilter = null`, then `ui.renderFilters(); ui.renderArticles();` (Review Focus 4). Extract the shared clear-search code into one function used by both.
  - Close search mode before opening Reels: the `reelsBtn` click calls `nav.closeSearch()` first (Review Focus 3). The viewer needs nothing: it sits above `z-index: 40`, and CSS also hides `#searchBar` under `body.viewer-open`, so add `body.viewer-open #searchBar { display: none; }` below `md` in Step 4.
  - After `openSharedReel()` in `initApp`, add `openNavHash()`: `parseNavHash(location.hash)`; `'reels'` → `reels.open()` only if `!ui.DOM.reelsBtn.disabled` (Review Focus 1); `'search'` → same as tapping Search. Then `history.replaceState` to drop the hash.

- [ ] **Step 6: Run** `npm test` — expected all PASS.

- [ ] **Step 7: Check in a real browser** (`npm run dev`, http://localhost:8788) at 390px and 1280px wide, dark and light: bar shows, active Home pill, Reels opens and bar hides, phone search expands and collapses, desktop search focuses header field, footer not hidden, theme toggles.

- [ ] **Step 8:** Leave changes in the working tree.

### Task 3: Advertise page, readme

**Files:**
- Modify: `web/advertise.html`
- Modify: `readme.md` (header/back-to-top mentions; features list; `test/web/` row in the tests table)
- Test: `test/web/sponsors.test.js` (append)

**Interfaces:**
- Consumes: Task 2 markup contract; `initColorScheme` from `web/src/ui/ColorScheme.js`; `setActiveItem` from Task 1.

- [ ] **Step 1: Write failing tests** in `test/web/sponsors.test.js`:
  - `advertise.html` has `#bottomNav` with the same five `data-nav-item`s in order.
  - home is `<a href="./">`, reels `<a href="./#reels">`, search `<a href="./#search">`, advertise has `aria-current="page"`, theme is `button#themeBtn`.
  - It loads a `<script type="module">`.

- [ ] **Step 2: Run** `node --test test/web/sponsors.test.js` — expected FAIL.

- [ ] **Step 3: Edit `web/advertise.html`:** add the nav markup (same classes and icons as Task 2; advertise marked `is-active` + `aria-current="page"` in the markup so it's right before JS), bottom padding on the container, and before `</body>`:
  `<script type="module">import { initColorScheme } from './src/ui/ColorScheme.js'; initColorScheme(document.getElementById('themeBtn'));</script>`. Keep the "Back to Elite Engineering" link.

- [ ] **Step 4: Update `readme.md`:** describe the bottom nav in the features list, replace back-to-top mentions, note `#reels` / `#search` arrival hashes next to the `?reel=` / `?q=` links, add the bottom nav to the `test/web/` row.

- [ ] **Step 5: Run** `npm test` — expected all PASS. Then check http://localhost:8788/advertise in both themes and both widths; tap Reels and Search and confirm the home page opens Reels / phone search.

- [ ] **Step 6:** Leave changes in the working tree; report that only the Pages site changes (no Worker change).
