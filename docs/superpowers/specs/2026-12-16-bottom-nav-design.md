# Floating glass bottom nav

## Why

The site's actions are scattered: search, Reels and theme sit in the header, and the Advertise page is only linked from the footer. A floating bottom bar in Apple's glass style (a translucent, blurred pill; see the App Store / iOS tab bars) puts them all in one place, in reach on phones and desktops alike.

## Goals

- One floating pill at the bottom of `index.html` and `advertise.html`, on every screen size.
- **Icons only**, no labels; every button has an `aria-label` (and `title` on desktop).
- Items, in order: **Home**, **Reels**, **Search**, **Advertise**, **Theme**.
- The active item gets a lighter glass pill behind its icon.
- Works and looks right in both themes.

## Non-goals

- No hide-on-scroll or minimizing bar (can come later).
- No SVG refraction / "real" Liquid Glass lens effect.
- No new pages or items beyond the five above.

## Anti-goals

- The bar must never cover the article viewer or Reels, or flash in after load.
- It must not break the iOS Safari `filter` rule from `agents.md` (no `filter` inside an element that has one).

## Approaches

- **A. Static markup in each page + a small `web/src/ui/BottomNav.js` (picked).** The bar is plain HTML in both pages, glass is CSS only (`backdrop-filter`, thin light border, soft highlight). Shows on first paint, links are crawlable, same pattern as the back-to-top button. Cost: ~15 lines of markup repeated in two pages.
- B. Inject the bar from one JS module. No duplication, but it pops in after JS loads, links vanish for crawlers, and `advertise.html` would need a module just for it.
- C. A plus an SVG displacement filter for the lens effect. Chrome only, falls back to plain glass elsewhere, and collides with the iOS `filter` problem. Not worth it.

## Behavior

- **Home**: on the home page, scrolls to the top and clears search and company filter; on Advertise, a link to `./`. It replaces the back-to-top button, which is removed (`BackToTop.js`, its markup, CSS and the `initBackToTop` call).
- **Reels**: the existing `#reelsBtn` moves into the bar (same id, same disabled rule while there are no articles). On Advertise it links to `./#reels`, and `main.js` opens Reels once articles are loaded when the hash is `#reels`.
- **Search**:
  - Desktop (`md` and up): the search field stays in the header; the icon scrolls to top and focuses it.
  - Phones: the header search field is hidden. Tapping the icon turns the bar into the search field (the pill stretches, icons give way to the input and a close ✕, keyboard opens). ✕ or Escape clears nothing extra, just closes it back into the bar; the query stays applied. There is still a single `#searchInput`, so the search wiring in `main.js` doesn't change.
  - On Advertise it links to `./#search`, which focuses the search on arrival.
- **Advertise**: link to `advertise`; active on that page. The footer link stays.
- **Theme**: the existing `#themeBtn` moves into the bar, still driven by `ColorScheme.js`. `advertise.html` gains a small module script that calls `initColorScheme`, so the toggle works there too.
- **Active item**: Home on the home page, Advertise on the Advertise page, Search while the phone search is open.
- **Hidden** while the article viewer or Reels is open (`body.viewer-open`, `body.reels-open`), like the back-to-top button today.

## Look

- Centered, floating 16px above the bottom edge plus `env(safe-area-inset-bottom)`; content gets bottom padding so the footer isn't hidden under it.
- Dark theme: dark translucent glass, strong blur and saturation, 1px light border, subtle top highlight. Light theme: white translucent glass, dark icons, remapped in the light block at the end of `style.css`.
- The header keeps only the site name (and, on desktop, the search field).
- Respects `prefers-reduced-motion` for the search expand and active-pill transitions.

## Left to the builder

Exact sizes, blur values, icon choices (Font Awesome, already loaded), and transition timing. Tests for `BottomNav.js` logic that can run under `node:test` (active item, `#reels` / `#search` hash handling). Update `readme.md` where it describes the header and back-to-top.

## Amendment (2026-12-16): top bar and search at the top

Asked after the first version shipped to the working tree:

- The header becomes a **sticky glass top bar** (`header#topBar`) with only an **EE** mark (the full name stays in the `<h1>` as screen-reader text) and the **company logos**, which scroll sideways on every screen (no wrapping on desktop).
- **Search is only a button** in the bottom nav, on phones and desktops alike. Tapping it expands the field **centered over the top bar**; ✕ or Escape folds it back, the query stays applied, Home clears it. The desktop header field and the phone bottom search mode are gone; the bottom nav stays visible with Search active.
- The top bar's blur is on `::before`, not on the header, so the logos' `grayscale` filter is never nested inside another filter (iOS Safari clipping).

## Amendment (2026-12-16): nav always on screen

- Like Instagram, the bottom nav stays up over **Reels** and the **article viewer** (z-index 60), instead of hiding. Reels is marked active while open (BottomNav watches `body.reels-open`).
- Reels' text/actions and the viewer's iframe keep `--nav-space` free at the bottom, so the bar covers none of their content.
- Home and Search close the viewer and Reels first; Reels does nothing while already in Reels.
- Over Reels the nav keeps its dark glass in both themes, as Reels is always dark.
