# From a reel into the post, on the same screen

## Why

Reels sends every post to a new tab. For blogs that allow iframes (`Feed.embeddable`), the reader should keep reading what the reel showed without feeling they left it: the blog's own page (the iframe in `ArticleViewer`, unchanged) takes over from the reel smoothly, and closing it lands back on the same reel.

## Goals

- "Read full article" on an embeddable reel opens `ArticleViewer` over Reels.
- No blank screen or spinner in between: the reel holds the screen while the post loads, then the post fades in over it.
- Closing returns to the same reel, intact, with swiping working again.

## Non-goals

- Reading from the feed's own text (a reader mode) — the owner wants the blog's page.
- The grid keeps growing from its card; the "Open" action in Reels keeps opening a new tab; non-embeddable reels keep opening a new tab.

## Approaches

The owner first considered a reader mode built from the feeds' full text (23 of 38 feeds carry it) and turned it down to keep the blog's original page. Within the iframe, the only way is to let the reel stand in for the loading time, as below.

## Design

1. **Tap "Read full article"** on an embeddable reel: the reel stays; its `.reels-info` and `.reels-actions` lift and fade out (~250 ms); the viewer's top bar slides down from the top with company and title; a thin progress bar under it shows loading. The viewer's background is transparent and its iframe invisible during this phase, so the reel shows through. No spinner.
2. **When the iframe loads, or after 3 s at most**, the iframe fades in over the reel with a slight rise (opacity 0→1, 16 px→0, ~300 ms) and the progress bar goes away.
3. **Close** (✕ or Esc): the iframe fades out, the top bar slides up, the reel's text comes back; the viewer hides and Reels is exactly where it was.
- While the viewer is open over Reels it sits above it (z-index above 50), and Reels ignores its keys (arrows, Esc), so Esc closes only the viewer.
- Reduced motion: fades only.
- Both themes; no nested CSS `filter`.

## Left to the builder

Easing, exact durations, the progress bar's look, and how Reels and the viewer are wired (one shared `ArticleViewer`).
